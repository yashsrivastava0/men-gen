// Cuts evenly spaced still pictures out of a screen recording, so that workers who see only pictures can see it.
//   swift frames.swift <recording> <start of the picture files> <how many> <longest side in points>
// Writes <start><n>.jpg and prints how many it wrote. AVFoundation is part of macOS; swift comes with the Command
// Line Tools. Run by frames.ts.
import AVFoundation
import AppKit

let given = CommandLine.arguments
guard given.count == 5, let count = Int(given[3]), let side = Int(given[4]) else { exit(2) }
let asset = AVURLAsset(url: URL(fileURLWithPath: given[1]))
let seconds = CMTimeGetSeconds(asset.duration)
guard seconds > 0, !asset.tracks(withMediaType: .video).isEmpty else {
  FileHandle.standardError.write("there is no film in it\n".data(using: .utf8)!)
  exit(1)
}
let maker = AVAssetImageGenerator(asset: asset)
maker.appliesPreferredTrackTransform = true
maker.maximumSize = CGSize(width: side, height: side)
// without these the nearest key frame is given, which in a screen recording may be the same picture every time
maker.requestedTimeToleranceBefore = .zero
maker.requestedTimeToleranceAfter = .zero

var made = 0
for n in 0..<count {
  let at = CMTime(seconds: seconds * (Double(n) + 0.5) / Double(count), preferredTimescale: 600)
  guard let picture = try? maker.copyCGImage(at: at, actualTime: nil),
        let jpeg = NSBitmapImageRep(cgImage: picture).representation(using: .jpeg, properties: [.compressionFactor: 0.8]) else { continue }
  if (try? jpeg.write(to: URL(fileURLWithPath: "\(given[2])\(n + 1).jpg"))) != nil { made += 1 }
}
print(made)
