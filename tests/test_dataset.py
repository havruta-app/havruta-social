import json, sys, tempfile, unittest, wave
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "voice"))
import dataset

TEXT = "אחת שתיים שלוש ארבע חמש. שש שבע שמונה תשע עשר אחת שתיים שלוש. ארבע חמש שש."


class Dataset(unittest.TestCase):
    def words(s):
        return [(w, i * 1.0, i * 1.0 + 0.9) for i, w in enumerate(TEXT.split())]
    def test_samples_are_4_to_8_seconds_and_keep_the_words_in_order(s):
        got = dataset.segments(s.words())
        s.assertTrue(got); s.assertTrue(all(4 <= b - a <= 8 for a, b, _ in got), got); s.assertIn(" ".join(t for _, _, t in got), TEXT)
    def test_wer(s):
        s.assertEqual(dataset.wer("מודל, זה טוב".split(), "מודל זה טוב.".split()), 0)
        s.assertAlmostEqual(dataset.wer("א ב ג ד".split(), "א ז ג".split()), 0.5)
    def test_the_manifest_is_rewritten_per_reel_and_bench_holds_no_words(s):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d); work = root / "work"; work.mkdir(); (root / "algo").mkdir()
            with wave.open(str(work / "voice.wav"), "wb") as w:
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(8000); w.writeframes(b"\0\0" * 8000 * 20)
            meta = {"chapters": [{"text": TEXT}]}
            (work / "timeline.json").write_text(json.dumps({"heard": True, "script": True, "raw": TEXT, "device": "cpu", "subtitles": [{"words": s.words()}]}))
            for _ in range(2):
                dataset.keep("vs-x", work, meta, root)
            rows = [json.loads(x) for x in (root / "training/dor_voice_dataset/metadata.jsonl").read_text().splitlines()]
            s.assertEqual(len(rows), len(dataset.segments(s.words())))
            for r in rows:
                with wave.open(str(root / "training/dor_voice_dataset" / r["file_name"])) as w:
                    s.assertAlmostEqual(w.getnframes() / 8000, r["seconds"] + 0.2, delta=0.11)
            bench = (root / "algo/whisper_bench.json").read_text()
            s.assertEqual([i["wer"] for i in json.loads(bench)["items"]], [0]); s.assertNotIn("שתיים", bench)


if __name__ == "__main__":
    unittest.main()
