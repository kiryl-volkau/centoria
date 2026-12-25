// Speaks lines of text into WAV files with the voices built into macOS. It stays open, because loading a voice
// takes longer than speaking a sentence. Requests come as lines of JSON on standard input:
//   {"id": "1", "voice": "<identifier>", "rate": 0.5, "text": "...", "path": "/private/dir/file.wav"}
// Each is answered by {"id": "1", "ok": true}. "--voices" prints what is installed and ends.
import AVFoundation
import Foundation

struct Request: Decodable { let id: String; let voice: String; let rate: Float; let text: String; let path: String }

func answer(_ value: Any) {
  guard var data = try? JSONSerialization.data(withJSONObject: value, options: [.withoutEscapingSlashes]) else { return }
  data.append(10)
  FileHandle.standardOutput.write(data)
}

/** The page and the shaping of whispers expect mono 16-bit samples. */
func wav(_ samples: [Int16], _ rate: Int) -> Data {
  var out = Data()
  func put<T: FixedWidthInteger>(_ v: T) { withUnsafeBytes(of: v.littleEndian) { out.append(contentsOf: $0) } }
  let bytes = samples.count * 2
  out.append(contentsOf: Array("RIFF".utf8)); put(UInt32(36 + bytes)); out.append(contentsOf: Array("WAVEfmt ".utf8))
  put(UInt32(16)); put(UInt16(1)); put(UInt16(1)); put(UInt32(rate)); put(UInt32(rate * 2)); put(UInt16(2)); put(UInt16(16))
  out.append(contentsOf: Array("data".utf8)); put(UInt32(bytes))
  samples.withUnsafeBytes { out.append(contentsOf: $0) }
  return out
}

final class Speaker {
  private let synthesizer = AVSpeechSynthesizer()
  private var voices: [String: AVSpeechSynthesisVoice] = [:]

  func speak(_ r: Request) -> Bool {
    if voices[r.voice] == nil { voices[r.voice] = AVSpeechSynthesisVoice(identifier: r.voice) }
    guard let voice = voices[r.voice] else { return false }
    let utterance = AVSpeechUtterance(string: r.text)
    utterance.voice = voice
    utterance.rate = r.rate
    var samples: [Int16] = []
    var rate = 0
    var done = false
    synthesizer.write(utterance) { buffer in
      guard let b = buffer as? AVAudioPCMBuffer, b.frameLength > 0 else { done = true; return }
      rate = Int(b.format.sampleRate)
      let step = b.stride
      if let p = b.int16ChannelData { for i in 0..<Int(b.frameLength) { samples.append(p[0][i * step]) } }
      else if let p = b.floatChannelData { for i in 0..<Int(b.frameLength) { samples.append(Int16(max(-1, min(1, p[0][i * step])) * 32767)) } }
      else if let p = b.int32ChannelData { for i in 0..<Int(b.frameLength) { samples.append(Int16(truncatingIfNeeded: p[0][i * step] >> 16)) } }
    }
    let limit = Date().addingTimeInterval(20)
    while !done && Date() < limit { RunLoop.current.run(mode: .default, before: Date().addingTimeInterval(0.004)) }
    if !done { synthesizer.stopSpeaking(at: .immediate) }
    guard done, !samples.isEmpty else { return false }
    return (try? wav(samples, rate).write(to: URL(fileURLWithPath: r.path))) != nil
  }
}

@main struct Speak {
  static func main() {
    if CommandLine.arguments.contains("--voices") {
      answer(AVSpeechSynthesisVoice.speechVoices().map { ["id": $0.identifier, "name": $0.name, "gender": $0.gender.rawValue, "quality": $0.quality.rawValue, "locale": $0.language.replacingOccurrences(of: "-", with: "_")] })
      return
    }
    let speaker = Speaker()
    while let line = readLine() {
      guard let request = try? JSONDecoder().decode(Request.self, from: Data(line.utf8)) else { continue }
      answer(["id": request.id, "ok": speaker.speak(request)])
    }
  }
}
