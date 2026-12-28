"""Run a synthetic capacity scenario locally."""
import argparse
import json
from plan import read
from renewal import analyze

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("scenario")
    print(json.dumps(analyze(read(parser.parse_args().scenario)), ensure_ascii=False, indent=2))
