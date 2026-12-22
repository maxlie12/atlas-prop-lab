// Adafruit NeoPixel stand-in for the Gate 01 digital twin: keeps the pixel buffer and a log
// of every show() with its µs timestamp, so tests can check what a WS2812B stick displays.
#pragma once
#include "Arduino.h"
#define NEO_GRB 0x52
#define NEO_KHZ800 0x0000

struct PixelFrame {
  uint64_t atUs;
  std::vector<uint32_t> pixels;
};
namespace mock {
inline std::vector<PixelFrame> &pixelFrames() { static std::vector<PixelFrame> value; return value; }
}  // namespace mock

class Adafruit_NeoPixel {
 public:
  Adafruit_NeoPixel(uint16_t count, int16_t pin, uint16_t) : pin_(pin), pixels_(count, 0) {}
  void begin() { begun_ = true; }
  void show() { mock::pixelFrames().push_back(PixelFrame{mock::us(), pixels_}); }
  void setBrightness(uint8_t value) { brightness_ = value; }
  void setPixelColor(uint16_t index, uint32_t color) { if (index < pixels_.size()) pixels_[index] = color; }
  void clear() { std::fill(pixels_.begin(), pixels_.end(), 0); }
  static uint32_t Color(uint8_t r, uint8_t g, uint8_t b) { return (uint32_t(r) << 16) | (uint32_t(g) << 8) | b; }
  uint16_t numPixels() const { return static_cast<uint16_t>(pixels_.size()); }
  uint8_t getBrightness() const { return brightness_; }
  int16_t pin() const { return pin_; }
  bool begun() const { return begun_; }
 private:
  int16_t pin_;
  std::vector<uint32_t> pixels_;
  uint8_t brightness_ = 255;
  bool begun_ = false;
};
