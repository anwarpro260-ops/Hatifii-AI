import unittest
from pathlib import Path

from core.data import encode_conversations, load_conversations
from core.tokenizer import BOS_ID, EOS_ID


class DataTests(unittest.TestCase):
    def test_seed_corpus_loads(self):
        path = Path(__file__).parents[1] / "data" / "seed_conversations.jsonl"
        examples = load_conversations(path)
        self.assertGreaterEqual(len(examples), 20)
        self.assertTrue(all(item["user"] and item["assistant"] for item in examples))

    def test_conversation_stream_has_turn_markers(self):
        tokens = encode_conversations([{"user": "Salam", "assistant": "Labas"}])
        self.assertEqual(tokens[0], BOS_ID)
        self.assertIn(EOS_ID, tokens)
        self.assertGreater(len(tokens), 20)


if __name__ == "__main__":
    unittest.main()
