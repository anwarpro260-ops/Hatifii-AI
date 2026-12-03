import unittest

from core.tokenizer import BOS_ID, EOS_ID, TURN_END_ID, encode, decode


class TokenizerTests(unittest.TestCase):
    def test_round_trip_multilingual_utf8(self):
        samples = ["Hello, Hatifii!", "سلام، كيف داير؟", "Labas a khouya, kif dayr?"]
        for sample in samples:
            self.assertEqual(decode(encode(sample)), sample)

    def test_control_tokens(self):
        self.assertEqual(encode("abc", add_bos=True, add_eos=True), [BOS_ID, 101, 102, 103, EOS_ID])
        self.assertNotEqual(TURN_END_ID, EOS_ID)


if __name__ == "__main__":
    unittest.main()
