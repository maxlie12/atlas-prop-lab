// Shooter firmware for the Arc Bow core and the handheld IR emitter (MKE-K01 or
// ESP32-S3-DevKitC-1). Hall draw sensing -> DRAW_START / DRAW_READY / FIRE over USB serial,
// plus one coded 38 kHz IR packet per FIRE for the impact armour.
//
// Feel (optional parts; the firmware runs the same with them unplugged):
//   - an 8-LED WS2812B stick fills as the draw deepens, turns cyan at READY and runs a light
//     to the front on FIRE (Adafruit NeoPixel, as in the other role firmware);
//   - a coin vibration motor gives a short buzz on FIRE and a long one on a confirmed hit.
//
// Bench commands (one character over serial, ignored by the Unity bridge):
//   ?  print ATLAS_PROP_INFO with device id, pins, rest level and thresholds
//   h  toggle ATLAS_HALL lines (10 Hz raw reading) for placing the magnet
//   r  re-measure the rest level (string must be at rest)
//   v  hit buzz: the bench page (or the bridge) sends it when the armour confirms this shot
//   t  feel test: sweep the LED stick once and buzz, to check the wiring
// Text lines never start with '{', so JSON consumers skip them.
#include <Arduino.h>
#include <Adafruit_NeoPixel.h>

namespace Pins {
constexpr uint8_t HallAnalog = 4;  // ADC1; KY-024 AO, metered <= 3.3 V before connecting
constexpr uint8_t IrTx = 5;        // 2N2222 base through 1 kOhm, never the IR LED directly
constexpr uint8_t ChargeBar = 12;  // WS2812B DIN through a 74AHCT125 (3.3 -> 5 V) and 330 Ohm
constexpr uint8_t Buzz = 13;       // 2N2222 base through 1 kOhm; motor + flyback diode on the collector
}

namespace Tuning {
constexpr uint16_t DrawStartCounts = 150;  // |reading - rest| that starts a draw
constexpr uint16_t DrawReadyCounts = 600;  // deviation that arms a shot
constexpr uint32_t SampleMs = 2;
constexpr uint32_t RefireLockMs = 250;     // no second FIRE from one release bounce
constexpr uint32_t CarrierHz = 38000;
constexpr uint8_t ShooterAddress = 0xA1;   // packet address byte: Atlas bow #1
}

namespace Feel {
constexpr uint8_t BarLeds = 8;
constexpr uint8_t Brightness = 48;     // of 255; 8 pixels then stay far inside a USB port's budget
constexpr uint32_t FrameMs = 20;       // the stick refreshes at most 50 times a second
constexpr uint32_t ChaseMs = 200;      // after FIRE a light runs from the hand to the front
constexpr uint32_t FireBuzzMs = 60;    // about the length of the IR packet
constexpr uint32_t HitBuzzMs = 180;    // longer, so a hit feels different from a shot
constexpr uint32_t TestMs = 800;
}

enum class Draw { Rest, Drawing, Ready };

Draw draw = Draw::Rest;
int restLevel = 0;
uint32_t sequenceNumber = 0;
uint8_t shotId = 0;
uint32_t lastFireAt = 0;
uint32_t lastSampleAt = 0;
bool hallMonitor = false;
uint32_t lastMonitorAt = 0;
int lastRaw = 0;
int lastDeviation = 0;

Adafruit_NeoPixel bar(Feel::BarLeds, Pins::ChargeBar, NEO_GRB + NEO_KHZ800);
uint32_t lastFrameAt = 0;
uint32_t shownFrame = 0xFFFFFFFF;  // signature of what the stick shows, to skip identical frames
uint32_t chaseFrom = 0;
bool chasing = false;
uint32_t testFrom = 0;
bool testing = false;
uint32_t buzzUntil = 0;
bool buzzing = false;

void emit(const char *action, uint32_t now, int deviation) {
  Serial.printf(
      "{\"v\":1,\"deviceId\":\"archer-bow-01\",\"role\":\"ARCHER\",\"seq\":%lu,"
      "\"type\":\"PLAYER_INTENT\",\"action\":\"%s\",\"shot\":%u,\"hall\":%d,\"atMs\":%lu}\n",
      static_cast<unsigned long>(++sequenceNumber), action, shotId, deviation,
      static_cast<unsigned long>(now));
}

void setStatus(uint8_t red, uint8_t green, uint8_t blue) {
#ifdef RGB_BUILTIN
  rgbLedWrite(RGB_BUILTIN, red, green, blue);
#endif
}

// NEC-style frame: 9 ms mark + 4.5 ms space, then address, ~address, shot, ~shot (LSB
// first; 562 us mark, 562/1687 us space), then a closing mark. ~68 ms, blocking by design.
void mark(uint32_t us) {
  ledcWrite(Pins::IrTx, 128);
  delayMicroseconds(us);
}

void space(uint32_t us) {
  ledcWrite(Pins::IrTx, 0);
  delayMicroseconds(us);
}

void sendPacket(uint8_t address, uint8_t command) {
  const uint8_t bytes[4] = {address, static_cast<uint8_t>(~address), command, static_cast<uint8_t>(~command)};
  mark(9000);
  space(4500);
  for (uint8_t value : bytes) {
    for (uint8_t bit = 0; bit < 8; bit++) {
      mark(562);
      space((value >> bit) & 1 ? 1687 : 562);
    }
  }
  mark(562);
  space(0);
}

const char *drawName() {
  return draw == Draw::Rest ? "rest" : draw == Draw::Drawing ? "drawing" : "ready";
}

// banner = "ATLAS_PROP_READY" at boot; "ATLAS_PROP_INFO" on request, so the bridge does not
// mistake a bench query for a reboot.
void printIdentity(const char *banner) {
  Serial.printf("%s v1 archer-bow-01 hall=%u ir=%u hallRest=%d start=%u ready=%u bar=%u buzz=%u\n", banner,
                Pins::HallAnalog, Pins::IrTx, restLevel, Tuning::DrawStartCounts, Tuning::DrawReadyCounts,
                Pins::ChargeBar, Pins::Buzz);
}

// ---- Feel: charge bar and vibration, never blocking the 2 ms Hall sampling ----------------
void buzz(uint32_t now, uint32_t ms) {
  if (!buzzing || now + ms > buzzUntil) buzzUntil = now + ms;
  buzzing = true;
  digitalWrite(Pins::Buzz, HIGH);
}

void updateBuzz(uint32_t now) {
  if (buzzing && static_cast<int32_t>(now - buzzUntil) >= 0) {
    buzzing = false;
    digitalWrite(Pins::Buzz, LOW);
  }
}

// How many LEDs a draw of this depth lights in amber: 1 at DRAW_START up to 7 just short of
// DRAW_READY, where all 8 turn cyan.
uint8_t barLevel(int deviation) {
  if (deviation < Tuning::DrawStartCounts) return 0;
  const long span = Tuning::DrawReadyCounts - Tuning::DrawStartCounts;
  const long level = 1 + (static_cast<long>(deviation) - Tuning::DrawStartCounts) * (Feel::BarLeds - 1) / span;
  return static_cast<uint8_t>(level > Feel::BarLeds ? Feel::BarLeds : level);
}

// LED 0 sits by the hand, LED 7 by the front of the aiming tube.
void renderBar(uint32_t now, bool force) {
  if (!force && now - lastFrameAt < Feel::FrameMs) return;
  uint8_t mode = 0, value = 0;  // 0 off, 1 drawing (amber fill), 2 ready (cyan), 3 chase, 4 test
  if (testing && now - testFrom < Feel::TestMs) { mode = 4; value = static_cast<uint8_t>((now - testFrom) * Feel::BarLeds / Feel::TestMs); }
  else if (chasing && now - chaseFrom < Feel::ChaseMs) { mode = 3; value = static_cast<uint8_t>((now - chaseFrom) * Feel::BarLeds / Feel::ChaseMs); }
  else if (draw == Draw::Ready) mode = 2;
  else if (draw == Draw::Drawing) { mode = 1; value = barLevel(lastDeviation); }
  testing = mode == 4;
  chasing = mode == 3;
  const uint32_t frame = (static_cast<uint32_t>(mode) << 8) | value;
  if (frame == shownFrame) return;
  shownFrame = frame;
  lastFrameAt = now;
  for (uint8_t i = 0; i < Feel::BarLeds; i++) {
    uint32_t color = 0;
    if (mode == 1 && i < value) color = Adafruit_NeoPixel::Color(255, 120, 0);
    else if (mode == 2) color = Adafruit_NeoPixel::Color(0, 200, 255);
    else if (mode == 3 && (i == value || i + 1 == value)) color = i == value ? Adafruit_NeoPixel::Color(255, 255, 255) : Adafruit_NeoPixel::Color(0, 90, 120);
    else if (mode == 4 && i <= value) color = Adafruit_NeoPixel::Color(0, 255, 80);
    bar.setPixelColor(i, color);
  }
  bar.show();
}

int measureRest() {
  long sum = 0;
  for (int i = 0; i < 64; i++) {
    sum += analogRead(Pins::HallAnalog);
    delay(2);
  }
  return static_cast<int>(sum / 64);
}

void handleCommand(char command) {
  switch (command) {
    case '?':
      printIdentity("ATLAS_PROP_INFO");
      break;
    case 'h':
      hallMonitor = !hallMonitor;
      Serial.printf("ATLAS_HALL_MONITOR %s\n", hallMonitor ? "on" : "off");
      break;
    case 'v':
      buzz(millis(), Feel::HitBuzzMs);
      break;
    case 't':
      if (draw != Draw::Rest) break;
      testing = true;
      testFrom = millis();
      buzz(testFrom, 100);
      renderBar(testFrom, true);
      break;
    case 'r':
      if (draw != Draw::Rest) {
        Serial.print("ATLAS_HALL_REST busy: release the string first\n");
        break;
      }
      restLevel = measureRest();
      printIdentity("ATLAS_PROP_INFO");
      break;
    default:
      break;
  }
}

void setup() {
  Serial.begin(115200);
  ledcAttach(Pins::IrTx, Tuning::CarrierHz, 8);  // Arduino-ESP32 core 3.x pin-based LEDC
  ledcWrite(Pins::IrTx, 0);
  analogReadResolution(12);
  pinMode(Pins::Buzz, OUTPUT);
  digitalWrite(Pins::Buzz, LOW);
  bar.begin();
  bar.setBrightness(Feel::Brightness);
  renderBar(millis(), true);

  // Calibrate the undrawn rest level; the string must be at rest during boot.
  restLevel = measureRest();
  setStatus(0, 0, 12);
  printIdentity("ATLAS_PROP_READY");
}

void loop() {
  while (Serial.available() > 0) handleCommand(static_cast<char>(Serial.read()));

  const uint32_t now = millis();
  updateBuzz(now);
  renderBar(now, false);
  if (now - lastSampleAt < Tuning::SampleMs) return;
  lastSampleAt = now;

  lastRaw = analogRead(Pins::HallAnalog);
  const int deviation = abs(lastRaw - restLevel);
  lastDeviation = deviation;
  if (hallMonitor && now - lastMonitorAt >= 100) {
    lastMonitorAt = now;
    Serial.printf("ATLAS_HALL raw=%d rest=%d dev=%d state=%s\n", lastRaw, restLevel, deviation, drawName());
  }
  switch (draw) {
    case Draw::Rest:
      if (deviation >= Tuning::DrawStartCounts) {
        draw = Draw::Drawing;
        emit("DRAW_START", now, deviation);
        setStatus(12, 8, 0);
      }
      break;
    case Draw::Drawing:
      if (deviation >= Tuning::DrawReadyCounts) {
        draw = Draw::Ready;
        emit("DRAW_READY", now, deviation);
        setStatus(30, 18, 0);
      } else if (deviation < Tuning::DrawStartCounts) {
        draw = Draw::Rest;  // let down before READY: no shot
        setStatus(0, 0, 12);
      }
      break;
    case Draw::Ready:
      if (deviation < Tuning::DrawStartCounts) {
        draw = Draw::Rest;
        if (now - lastFireAt >= Tuning::RefireLockMs) {
          lastFireAt = now;
          shotId = shotId == 255 ? 1 : shotId + 1;
          emit("FIRE", now, deviation);
          setStatus(0, 30, 30);
          buzz(now, Feel::FireBuzzMs);
          chasing = true;
          chaseFrom = now;
          renderBar(now, true);  // first chase frame lights while the packet goes out
          sendPacket(Tuning::ShooterAddress, shotId);
          chaseFrom = millis();  // the run to the front starts once the ~68 ms packet is sent
          setStatus(0, 0, 12);
        }
      }
      break;
  }
}
