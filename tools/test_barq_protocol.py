import json
import unittest
from barq_protocol import parse_task

class ProtocolTests(unittest.TestCase):
    def setUp(self):
        self.task = dict(version=1,task_id="pilot-1",operation="inspect_link",path="index.html",label="مرصد التطوير",href="observatory/")
    def parse(self, **changes):
        return parse_task(json.dumps(self.task | changes).encode())
    def test_valid(self):
        self.assertEqual(self.parse()["task_id"],"pilot-1")
    def test_traversal(self):
        for p in ("../index.html","/index.html",".git/config","a/../index.html"):
            with self.assertRaises(ValueError):
                self.parse(path=p)
    def test_unknown_operation(self):
        with self.assertRaises(ValueError):
            self.parse(operation="shell")
    def test_extra_field(self):
        with self.assertRaises(ValueError):
            self.parse(command="echo hi")
    def test_duplicate(self):
        with self.assertRaises(ValueError):
            parse_task(b'{"version":1,"version":1}')
    def test_wrong_version(self):
        with self.assertRaises(ValueError):
            self.parse(version=True)
    def test_size(self):
        with self.assertRaises(ValueError):
            parse_task(b' ' * 16385)
if __name__ == "__main__":
    unittest.main()
