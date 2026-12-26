// Una versione leggera di un video: <in> <out> <larghezza> <kbps> <secondi> [audio | da=<secondo>]
// Con "da" il pezzo comincia lì: sono i tagli dei reel del telefono (public/reel, scelti in src/data/reels.ts).
// Senza "audio" è l'anteprima muta che gira da sola nelle schede; con "audio" la versione per il web di un originale troppo pesante.
import AVFoundation
let a = CommandLine.arguments
let asset = AVURLAsset(url: URL(fileURLWithPath: a[1]))
let sem = DispatchSemaphore(value: 0)
Task {
  let track = try await asset.loadTracks(withMediaType: .video)[0]
  let (size, tf, fps, fmt) = try await track.load(.naturalSize, .preferredTransform, .nominalFrameRate, .formatDescriptions)
  let dur = try await asset.load(.duration).seconds
  let box = CGRect(origin: .zero, size: size).applying(tf)
  let full = CGSize(width: abs(box.width), height: abs(box.height))
  let sub = CMFormatDescriptionGetMediaSubType(fmt[0]); let cc = String((0..<4).map { Character(UnicodeScalar(UInt8((sub >> (24 - 8 * $0)) & 255))) })
  // mai più larga dell'originale: ingrandire pesa e non aggiunge niente
  let w = min(CGFloat(Double(a[3])!), (full.width / 2).rounded(.down) * 2), k = w / full.width, h = (full.height * k / 2).rounded() * 2
  let want = Double(a[5])!
  // i video corti si vedono interi, dei lunghi si prende il pezzo da cui viene la copertina
  let from = a.last!.hasPrefix("da=") ? Double(a.last!.dropFirst(3)) : nil
  let whole = from == nil && dur <= want + 1.5
  let len = whole ? dur : min(want, dur - (from ?? 0)), t0 = whole ? 0 : from ?? min(dur * 0.3, dur - want)
  let comp = AVMutableVideoComposition()
  comp.renderSize = CGSize(width: w, height: h)
  comp.frameDuration = CMTime(value: 1, timescale: CMTimeScale(min(30, max(12, fps.rounded()))))
  comp.colorPrimaries = AVVideoColorPrimaries_ITU_R_709_2; comp.colorTransferFunction = AVVideoTransferFunction_ITU_R_709_2; comp.colorYCbCrMatrix = AVVideoYCbCrMatrix_ITU_R_709_2
  let ins = AVMutableVideoCompositionInstruction(); ins.timeRange = CMTimeRange(start: .zero, duration: try await asset.load(.duration))
  let lay = AVMutableVideoCompositionLayerInstruction(assetTrack: track)
  lay.setTransform(tf.concatenating(CGAffineTransform(translationX: -box.minX, y: -box.minY)).concatenating(CGAffineTransform(scaleX: k, y: h / full.height)), at: .zero)
  ins.layerInstructions = [lay]; comp.instructions = [ins]
  let rd = try AVAssetReader(asset: asset)
  rd.timeRange = CMTimeRange(start: CMTime(seconds: t0, preferredTimescale: 600), duration: CMTime(seconds: len, preferredTimescale: 600))
  let ro = AVAssetReaderVideoCompositionOutput(videoTracks: [track], videoSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange])
  ro.videoComposition = comp; rd.add(ro)
  let out = URL(fileURLWithPath: a[2]); try? FileManager.default.removeItem(at: out)
  let wr = try AVAssetWriter(outputURL: out, fileType: .mp4); wr.shouldOptimizeForNetworkUse = true
  let wi = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: Int(w), AVVideoHeightKey: Int(h),
    AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: Int(Double(a[4])! * 1000), AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoMaxKeyFrameIntervalKey: 90]])
  wr.add(wi)
  var ao: AVAssetReaderTrackOutput?, ai: AVAssetWriterInput?
  if a.contains("audio"), let t = try await asset.loadTracks(withMediaType: .audio).first {
    ao = AVAssetReaderTrackOutput(track: t, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM]); rd.add(ao!)
    ai = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVNumberOfChannelsKey: 2, AVSampleRateKey: 48000, AVEncoderBitRateKey: 128000]); wr.add(ai!)
  }
  rd.startReading(); wr.startWriting(); wr.startSession(atSourceTime: rd.timeRange.start)
  let group = DispatchGroup()
  func pump(_ i: AVAssetWriterInput, _ o: AVAssetReaderOutput) {
    group.enter()
    i.requestMediaDataWhenReady(on: DispatchQueue(label: i.mediaType.rawValue)) {
      while i.isReadyForMoreMediaData {
        guard let b = o.copyNextSampleBuffer() else { i.markAsFinished(); group.leave(); return }
        i.append(b)
      }
    }
  }
  pump(wi, ro); if let ai, let ao { pump(ai, ao) }
  await withCheckedContinuation { c in group.notify(queue: .global()) { c.resume() } }
  await wr.finishWriting()
  // una riga che lo script sa leggere: da che punto dell'originale parte, e se è andata bene
  guard rd.status == .completed && wr.status == .completed else { print("ERRORE", String(describing: rd.error ?? wr.error)); exit(1) }
  print("{\"start\":\(String(format: "%.2f", t0)),\"width\":\(Int(full.width)),\"codec\":\"\(cc)\"}")
  sem.signal()
}
sem.wait()
