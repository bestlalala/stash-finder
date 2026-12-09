// 어따둠 앱 아이콘 세트: 핀(상자) 하나. 디자인 캔버스 '앱 아이콘' 보드와 같은 도형.
// 다시 만들기 (macOS):  swift scripts/make-icons.swift
// 만드는 파일 (assets/images/):
//   icon.png                  1024 라이트, 종이 바탕 꽉 채움 (iOS·공통)
//   icon-dark.png             1024 iOS 다크: 투명 바탕 + 밝은 주황 핀
//   icon-tinted.png           1024 iOS 틴트: 검정 바탕 + 흰 핀 (회색조)
//   android-icon-foreground.png  1024 투명, 핀만 안전 영역 안에
//   android-icon-background.png  1024 종이색 단색
//   android-icon-monochrome.png  1024 흰 핀 실루엣, 상자 자리는 비움
//   favicon.png               48 둥근 종이 바탕 + 핀 (가로줄 생략)
import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

func rgb(_ hex: UInt32, _ a: CGFloat = 1) -> CGColor {
  CGColor(srgbRed: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: a)
}
let paper = rgb(0xF5EFE6), paperLight = rgb(0xFFFBF5), tomato = rgb(0xE2502A)
let ember = rgb(0xFF7A50), ink = rgb(0x1C1714), white = rgb(0xFFFFFF), black = rgb(0x000000)

enum Hole { case fill(CGColor), clear }
enum Detail { case full, simple }

func makeContext(_ size: Int) -> CGContext {
  let ctx = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0,
                      space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  // y-down 좌표계 (SVG와 같게)
  ctx.translateBy(x: 0, y: CGFloat(size))
  ctx.scaleBy(x: 1, y: -1)
  return ctx
}

/// 180 viewBox 기준 핀. heightRatio = 핀 높이 / 캔버스, 핀을 가운데(살짝 위)에 둔다.
func drawPin(_ ctx: CGContext, size: Int, heightRatio: CGFloat, pin: CGColor, hole: Hole, detail: Detail) {
  let S = CGFloat(size)
  let s = S * heightRatio / 134
  ctx.saveGState()
  // 핀 bbox(42..138 × 26..160)의 가운데를 캔버스 가운데로, 핀 끝이 뾰족해 시각 중심이 위라 1.5% 내림
  ctx.translateBy(x: S / 2 - 90 * s, y: S / 2 + S * 0.015 - 93 * s)
  ctx.scaleBy(x: s, y: s)
  let k: CGFloat = 0.5523 * 48
  let p = CGMutablePath()
  p.move(to: CGPoint(x: 90, y: 160))
  p.addCurve(to: CGPoint(x: 42, y: 74), control1: CGPoint(x: 90, y: 160), control2: CGPoint(x: 42, y: 110))
  p.addCurve(to: CGPoint(x: 90, y: 26), control1: CGPoint(x: 42, y: 74 - k), control2: CGPoint(x: 90 - k, y: 26))
  p.addCurve(to: CGPoint(x: 138, y: 74), control1: CGPoint(x: 90 + k, y: 26), control2: CGPoint(x: 138, y: 74 - k))
  p.addCurve(to: CGPoint(x: 90, y: 160), control1: CGPoint(x: 138, y: 110), control2: CGPoint(x: 90, y: 160))
  p.closeSubpath()
  ctx.addPath(p); ctx.setFillColor(pin); ctx.fillPath()

  let box = detail == .full ? CGRect(x: 68, y: 58, width: 44, height: 34) : CGRect(x: 66, y: 56, width: 48, height: 38)
  ctx.addPath(CGPath(roundedRect: box, cornerWidth: 6, cornerHeight: 6, transform: nil))
  switch hole {
  case .fill(let c): ctx.setFillColor(c); ctx.fillPath()
  case .clear: ctx.setBlendMode(.clear); ctx.fillPath(); ctx.setBlendMode(.normal)
  }
  if detail == .full {
    // 상자 뚜껑선 + 손잡이. 구멍을 비운 아이콘이면 핀 색으로 다시 그려 상자 모양을 남긴다.
    ctx.setStrokeColor(pin); ctx.setLineWidth(5)
    ctx.move(to: CGPoint(x: 68, y: 68)); ctx.addLine(to: CGPoint(x: 112, y: 68)); ctx.strokePath()
    ctx.setLineCap(.round)
    ctx.move(to: CGPoint(x: 82, y: 78)); ctx.addLine(to: CGPoint(x: 98, y: 78)); ctx.strokePath()
  }
  ctx.restoreGState()
}

func fill(_ ctx: CGContext, _ size: Int, _ c: CGColor, radius: CGFloat = 0) {
  let r = CGRect(x: 0, y: 0, width: size, height: size)
  ctx.addPath(CGPath(roundedRect: r, cornerWidth: radius, cornerHeight: radius, transform: nil))
  ctx.setFillColor(c); ctx.fillPath()
}

func save(_ ctx: CGContext, _ path: String, opaque: Bool = false) {
  var img = ctx.makeImage()!
  if opaque {
    // App Store 아이콘은 알파 채널이 없어야 한다
    let o = CGContext(data: nil, width: img.width, height: img.height, bitsPerComponent: 8, bytesPerRow: 0,
                      space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    o.draw(img, in: CGRect(x: 0, y: 0, width: img.width, height: img.height))
    img = o.makeImage()!
  }
  let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, UTType.png.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(dest, img, nil)
  CGImageDestinationFinalize(dest)
  print("wrote \(path)")
}

let dir = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "assets/images"

do { // iOS·공통 라이트
  let c = makeContext(1024); fill(c, 1024, paper)
  drawPin(c, size: 1024, heightRatio: 0.70, pin: tomato, hole: .fill(paperLight), detail: .full)
  save(c, "\(dir)/icon.png", opaque: true)
}
do { // iOS 다크: 바탕은 시스템이 깐다
  let c = makeContext(1024)
  drawPin(c, size: 1024, heightRatio: 0.70, pin: ember, hole: .fill(ink), detail: .full)
  save(c, "\(dir)/icon-dark.png")
}
do { // iOS 틴트: 회색조
  let c = makeContext(1024); fill(c, 1024, black)
  drawPin(c, size: 1024, heightRatio: 0.70, pin: white, hole: .fill(black), detail: .full)
  save(c, "\(dir)/icon-tinted.png", opaque: true)
}
do { // 안드로이드 적응형: 108dp 중 지름 66dp 안전 원 안에 들어오게 핀 높이 56%
  let c = makeContext(1024)
  drawPin(c, size: 1024, heightRatio: 0.56, pin: tomato, hole: .fill(paperLight), detail: .full)
  save(c, "\(dir)/android-icon-foreground.png")
}
do {
  let c = makeContext(1024); fill(c, 1024, paper)
  save(c, "\(dir)/android-icon-background.png", opaque: true)
}
do {
  let c = makeContext(1024)
  drawPin(c, size: 1024, heightRatio: 0.56, pin: white, hole: .clear, detail: .full)
  save(c, "\(dir)/android-icon-monochrome.png")
}
do { // 파비콘: 작은 크기라 상자 가로줄 생략, 크게 그려서 줄인다
  let big = makeContext(480); fill(big, 480, paper, radius: 480 * 0.22)
  drawPin(big, size: 480, heightRatio: 0.74, pin: tomato, hole: .fill(paperLight), detail: .simple)
  let img = big.makeImage()!
  let c = CGContext(data: nil, width: 48, height: 48, bitsPerComponent: 8, bytesPerRow: 0,
                    space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  c.interpolationQuality = .high
  c.draw(img, in: CGRect(x: 0, y: 0, width: 48, height: 48))
  save(c, "\(dir)/favicon.png")
}
