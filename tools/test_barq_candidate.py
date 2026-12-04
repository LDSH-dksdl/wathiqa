import hashlib
import unittest
from barq_candidate import candidate

def sha(data):
    return hashlib.sha256(data).hexdigest()

class CandidateTests(unittest.TestCase):
    def test_exact_bytes(self):
        data = b'prefix\r\nOLD\x00suffix'
        out, report = candidate(data, b'OLD', b'NEWER', sha(data))
        self.assertEqual(out, b'prefix\r\nNEWER\x00suffix')
        self.assertEqual(report["replacements"], 1)
        self.assertEqual(report["after_sha256"], sha(out))
    def test_stale(self):
        with self.assertRaises(ValueError):
            candidate(b'OLD', b'OLD', b'NEW', sha(b'other'))
    def test_missing(self):
        with self.assertRaises(ValueError):
            candidate(b'none', b'OLD', b'NEW', sha(b'none'))
    def test_duplicate(self):
        data = b'OLD OLD'
        with self.assertRaises(ValueError):
            candidate(data, b'OLD', b'NEW', sha(data))
    def test_overlap(self):
        with self.assertRaises(ValueError):
            candidate(b'aaa', b'aa', b'b', sha(b'aaa'))
    def test_empty(self):
        with self.assertRaises(ValueError):
            candidate(b'a', b'', b'b', sha(b'a'))
    def test_noop(self):
        with self.assertRaises(ValueError):
            candidate(b'a', b'a', b'a', sha(b'a'))

if __name__ == '__main__':
    unittest.main()
