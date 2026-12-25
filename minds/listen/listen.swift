// Turns one short recording into text with the recognition built into macOS. Nothing leaves the computer:
// SpeechTranscriber and DictationTranscriber only run on the device, with models the system already has.
//
//   listen <file.wav> [en|ru]   one line of JSON: {"text", "language", "confidence"}
//   listen --status             one line of JSON: {"en": "ready" | "missing" | "unsupported", "ru": ...}
//   listen --install en|ru      asks the system to fetch its own model. Only the operator runs this.
import AVFoundation
import Foundation
import Speech

struct Heard: Sendable { let text: String; let language: String; let confidence: Double }

let locales = ["en": Locale(identifier: "en_US"), "ru": Locale(identifier: "ru_RU")]

func same(_ a: Locale, _ b: Locale) -> Bool { a.identifier(.bcp47) == b.identifier(.bcp47) }

/** The newer transcriber where it knows the language, the dictation model otherwise. */
func module(_ language: String) async -> (any SpeechModule)? {
  guard let locale = locales[language] else { return nil }
  if SpeechTranscriber.isAvailable, await SpeechTranscriber.supportedLocales.contains(where: { same($0, locale) }) {
    return SpeechTranscriber(locale: locale, transcriptionOptions: [], reportingOptions: [], attributeOptions: [.transcriptionConfidence])
  }
  if await DictationTranscriber.supportedLocales.contains(where: { same($0, locale) }) {
    return DictationTranscriber(locale: locale, contentHints: [.shortForm], transcriptionOptions: [.punctuation], reportingOptions: [], attributeOptions: [.transcriptionConfidence])
  }
  return nil
}

/** The system's own model may be there without being reserved for this program, so the installed list is asked. */
func state(_ language: String) async -> String {
  guard let locale = locales[language], let m = await module(language) else { return "unsupported" }
  let installed = m is SpeechTranscriber ? await SpeechTranscriber.installedLocales : await DictationTranscriber.installedLocales
  return installed.contains { same($0, locale) } ? "ready" : "missing"
}

func gather(_ parts: [AttributedString]) -> (String, Double) {
  var text = ""
  var sum = 0.0
  var weight = 0.0
  for part in parts {
    for run in part.runs {
      let piece = String(part[run.range].characters)
      text += piece
      if let c = run.transcriptionConfidence { sum += c * Double(piece.count); weight += Double(piece.count) }
    }
  }
  return (text.trimmingCharacters(in: .whitespacesAndNewlines), weight > 0 ? sum / weight : 0)
}

func hear(_ url: URL, _ language: String) async throws -> Heard? {
  guard await state(language) == "ready", let m = await module(language) else { return nil }
  let file = try AVAudioFile(forReading: url)
  let analyzer = SpeechAnalyzer(modules: [m])
  // The last result is not always marked as final. A later one for the same moment replaces the earlier.
  let reading = Task { () throws -> [AttributedString] in
    var parts: [(start: Double, text: AttributedString)] = []
    func add(_ start: Double, _ text: AttributedString) { parts.removeAll { $0.start == start }; parts.append((start, text)) }
    if let t = m as? SpeechTranscriber { for try await r in t.results { add(r.range.start.seconds, r.text) } }
    if let t = m as? DictationTranscriber { for try await r in t.results { add(r.range.start.seconds, r.text) } }
    return parts.sorted { $0.start < $1.start }.map(\.text)
  }
  if let last = try await analyzer.analyzeSequence(from: file) { try await analyzer.finalizeAndFinish(through: last) } else { await analyzer.cancelAndFinishNow() }
  let (text, confidence) = gather(try await reading.value)
  return text.isEmpty ? nil : Heard(text: text, language: language, confidence: confidence)
}

func out(_ value: [String: Any]) {
  let data = try! JSONSerialization.data(withJSONObject: value, options: [.sortedKeys, .withoutEscapingSlashes])
  print(String(decoding: data, as: UTF8.self))
}

@main struct Listen {
  static func main() async {
    let args = Array(CommandLine.arguments.dropFirst())
    do {
      switch args.first {
      case "--status":
        out(["en": await state("en"), "ru": await state("ru")])
      case "--install":
        guard args.count == 2, let m = await module(args[1]) else { fputs("This language is not available here.\n", stderr); exit(2) }
        if let request = try await AssetInventory.assetInstallationRequest(supporting: [m]) { try await request.downloadAndInstall() }
        out([args[1]: await state(args[1])])
      case .some(let path):
        let url = URL(fileURLWithPath: path)
        let wanted = args.count > 1 && locales[args[1]] != nil ? [args[1]] : ["en", "ru"]
        async let first = hear(url, wanted[0])
        async let second = wanted.count > 1 ? hear(url, wanted[1]) : nil
        let found = [try? await first, try? await second].compactMap { $0 }.max { $0.confidence < $1.confidence }
        out(["text": found?.text ?? "", "language": found?.language ?? "", "confidence": found?.confidence ?? 0])
      default:
        fputs("listen <file.wav> [en|ru] | --status | --install en|ru\n", stderr)
        exit(2)
      }
    } catch {
      fputs("The recording could not be read.\n", stderr)
      exit(1)
    }
  }
}
