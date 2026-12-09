// 어따둠 스플래시 이미지: 핀(상자) + 워드마크 한 줄, 투명 배경 PNG
// 다시 만들기 (macOS, Pretendard 설치 필요):
//   swift scripts/make-splash.swift assets/images/splash-icon.png light
//   swift scripts/make-splash.swift assets/images/splash-icon-dark.png dark
import CoreGraphics
import CoreText
import Foundation
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
let out = args[1]
let isDark = args[2] == "dark"
let scale: CGFloat = args.count > 3 ? CGFloat(Double(args[3])!) : 4

func rgb(_ hex: UInt32, _ a: CGFloat = 1) -> CGColor {
  CGColor(srgbRed: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: a)
}
let pinColor = isDark ? rgb(0xFF7A50) : rgb(0xE2502A)
let holeColor = isDark ? rgb(0x1C1714) : rgb(0xFFFBF5)
let textColor = isDark ? rgb(0xF3ECE2) : rgb(0x2A211B)

// 1x 레이아웃 (pt)
let W: CGFloat = 120
let pinH: CGFloat = 60
let gap: CGFloat = 12
let fontSize: CGFloat = 28

// 워드마크
let font = CTFontCreateWithName("Pretendard-ExtraBold" as CFString, fontSize * scale, nil)
let attrs: [NSAttributedString.Key: Any] = [
  NSAttributedString.Key(kCTFontAttributeName as String): font,
  NSAttributedString.Key(kCTForegroundColorAttributeName as String): textColor,
  NSAttributedString.Key(kCTKernAttributeName as String): -0.04 * fontSize * scale,
]
let line = CTLineCreateWithAttributedString(NSAttributedString(string: "어따둠", attributes: attrs))
var ascent: CGFloat = 0, descent: CGFloat = 0, leading: CGFloat = 0
let textW = CGFloat(CTLineGetTypographicBounds(line, &ascent, &descent, &leading))
let capH = CTFontGetCapHeight(font)
// 한글 글자 높이는 ascent의 약 0.8배; 눈에 보이는 높이로 배치
let glyphBox = CTLineGetBoundsWithOptions(line, .useGlyphPathBounds)

let H = pinH + gap + glyphBox.height / scale + 4
let pxW = Int(W * scale), pxH = Int(ceil(H * scale))
let ctx = CGContext(data: nil, width: pxW, height: pxH, bitsPerComponent: 8, bytesPerRow: 0,
                    space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
ctx.setShouldAntialias(true)

// 핀: 180 viewBox의 핀(가로 42..138, 세로 26..160)을 pinH 높이로
do {
  ctx.saveGState()
  // y-down 좌표계로 바꾸기
  ctx.translateBy(x: 0, y: CGFloat(pxH))
  ctx.scaleBy(x: 1, y: -1)
  let s = pinH * scale / 134
  let pinW = 96 * s
  ctx.translateBy(x: (CGFloat(pxW) - pinW) / 2 - 42 * s, y: -26 * s + 2 * scale)
  ctx.scaleBy(x: s, y: s)
  let k: CGFloat = 0.5523 * 48
  let p = CGMutablePath()
  p.move(to: CGPoint(x: 90, y: 160))
  p.addCurve(to: CGPoint(x: 42, y: 74), control1: CGPoint(x: 90, y: 160), control2: CGPoint(x: 42, y: 110))
  p.addCurve(to: CGPoint(x: 90, y: 26), control1: CGPoint(x: 42, y: 74 - k), control2: CGPoint(x: 90 - k, y: 26))
  p.addCurve(to: CGPoint(x: 138, y: 74), control1: CGPoint(x: 90 + k, y: 26), control2: CGPoint(x: 138, y: 74 - k))
  p.addCurve(to: CGPoint(x: 90, y: 160), control1: CGPoint(x: 138, y: 110), control2: CGPoint(x: 90, y: 160))
  p.closeSubpath()
  ctx.addPath(p); ctx.setFillColor(pinColor); ctx.fillPath()
  // 상자
  ctx.addPath(CGPath(roundedRect: CGRect(x: 68, y: 58, width: 44, height: 34), cornerWidth: 6, cornerHeight: 6, transform: nil))
  ctx.setFillColor(holeColor); ctx.fillPath()
  ctx.setStrokeColor(pinColor); ctx.setLineWidth(5)
  ctx.move(to: CGPoint(x: 68, y: 68)); ctx.addLine(to: CGPoint(x: 112, y: 68)); ctx.strokePath()
  ctx.setLineCap(.round)
  ctx.move(to: CGPoint(x: 82, y: 78)); ctx.addLine(to: CGPoint(x: 98, y: 78)); ctx.strokePath()
  ctx.restoreGState()
}

// 글자 (CG 기본 y-up 좌표계: 바닥에서 위로)
let textX = (CGFloat(pxW) - glyphBox.width) / 2 - glyphBox.minX
let textY = 2 * scale - glyphBox.minY
ctx.textPosition = CGPoint(x: textX, y: textY)
CTLineDraw(line, ctx)
_ = capH; _ = textW

let img = ctx.makeImage()!
let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: out) as CFURL, UTType.png.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(dest, img, nil)
CGImageDestinationFinalize(dest)
print("\(out) \(pxW)x\(pxH) imageWidth=\(Int(W))")
