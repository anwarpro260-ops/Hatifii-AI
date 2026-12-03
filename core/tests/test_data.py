import unittest
from pathlib import Path

from core.data import encode_conversations, load_conversations
from core.tokenizer import BOS_ID, EOS_ID, TURN_END_ID


class DataTests(unittest.TestCase):
    def test_seed_corpus_loads(self):
        path = Path(__file__).parents[1] / "data" / "seed_conversations.jsonl"
        examples = load_conversations(path)
        self.assertGreaterEqual(len(examples), 20)
        self.assertTrue(all(item["messages"] for item in examples))

    def test_conversation_stream_has_turn_markers(self):
        examples = [{"messages": [
            {"role": "user", "content": "Salam"},
            {"role": "assistant", "content": "Labas"},
            {"role": "user", "content": "Kidayr?"},
            {"role": "assistant", "content": "Labas, hamdullah."},
        ]}]
        tokens = encode_conversations(examples)
        self.assertEqual(tokens[0], BOS_ID)
        self.assertEqual(tokens.count(TURN_END_ID), 2)
        self.assertEqual(tokens.count(EOS_ID), 1)

    def test_legacy_pair_is_normalized(self):
        examples = load_conversations_from_text('{"user":"Hi","assistant":"Hello"}')
        self.assertEqual([m["role"] for m in examples[0]["messages"]], ["user", "assistant"])

def load_conversations_from_text(text):
    import tempfile
    with tempfile.NamedTemporaryFile("w+", encoding="utf-8", delete=False) as handle:
        handle.write(text + "\n")
        path = handle.name
    try:
        return load_conversations(path)
    finally:
        Path(path).unlink(missing_ok=True)


if __name__ == "__main__":
    unittest.main()
