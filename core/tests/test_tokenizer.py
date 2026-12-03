import unittest

try:
    from core.tokenizer import BOS_ID, EOS_ID, encode, decode
    from core.data import encode_conversations
except ImportError:
    from tokenizer import BOS_ID, EOS_ID, encode, decode
    from data import encode_conversations


class TokenizerTests(unittest.TestCase):
    def test_round_trip_multilingual_utf8(self):
        samples = ["Hello, Hatifii!", "سلام، كيف داير؟", "Labas a khouya, kif dayr?"]
        for sample in samples:
            self.assertEqual(decode(encode(sample)), sample)

    def test_control_tokens(self):
        self.assertEqual(encode("abc", add_bos=True, add_eos=True), [BOS_ID, 100, 101, 102, EOS_ID])

    def test_conversation_boundaries(self):
        tokens = encode_conversations([{"user": "Hi", "assistant": "Hello"}])
        self.assertEqual(tokens[0], BOS_ID)
        self.assertIn(EOS_ID, tokens)


if __name__ == "__main__":
    unittest.main()
