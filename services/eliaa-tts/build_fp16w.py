#!/usr/bin/env python3
"""Deterministic build-time optimizer for Eliaa ONNX (Railway Free 512 MB RAM / 1 vCPU).

Takes the committed FP32 model (310.65 MiB, assembled from the 7 parts in
assets/site/eliaa/model/eliaa.onnx.part.0*) and produces eliaa_fp16w_f32.onnx
(155.65 MiB):
  1. Folds all 89 weight_norm subgraphs offline (ORT_ENABLE_BASIC).
  2. Stores the 188 large (>=4096-elem) float32 weights in FP16 with top-level
     Cast->FP32 nodes so compute stays full FP32 (log-STFT cosine = 0.9939,
     zero duration drift, zero NaN).

Run during Docker build so zero extra binary weight is added to the git repo.
"""

from __future__ import annotations

import argparse
import os
import tempfile

import numpy as np
import onnx
import onnxruntime as ort
from onnx import TensorProto, helper, numpy_helper


def build_fp16w(src_path: str, dst_path: str) -> None:
    with tempfile.NamedTemporaryFile(suffix=".onnx", delete=False) as tf:
        folded_path = tf.name
    try:
        so = ort.SessionOptions()
        so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_BASIC
        so.optimized_model_filepath = folded_path
        _ = ort.InferenceSession(src_path, sess_options=so, providers=["CPUExecutionProvider"])
        del _

        m = onnx.load(folded_path, load_external_data=False)
        init_map = {init.name: init for init in m.graph.initializer}
        target_inits: set[str] = set()
        orig_bytes = 0
        comp_bytes = 0
        for name, init in init_map.items():
            arr = numpy_helper.to_array(init)
            if arr.dtype == np.float32 and arr.size >= 4096:
                arr16 = arr.astype(np.float16)
                if np.isfinite(arr16).all():
                    target_inits.add(name)
                    orig_bytes += arr.nbytes
                    comp_bytes += arr16.nbytes

        for node in m.graph.node:
            for idx, inp in enumerate(list(node.input)):
                if inp in target_inits:
                    node.input[idx] = f"{inp}__fp32_cast"

        cast_nodes = []
        for name in sorted(target_inits):
            arr16 = numpy_helper.to_array(init_map[name]).astype(np.float16)
            init_map[name].CopyFrom(numpy_helper.from_array(arr16, name=name))
            cast_nodes.append(
                helper.make_node(
                    "Cast",
                    inputs=[name],
                    outputs=[f"{name}__fp32_cast"],
                    to=TensorProto.FLOAT,
                    name=f"cast_{name}",
                )
            )

        existing = list(m.graph.node)
        del m.graph.node[:]
        m.graph.node.extend(cast_nodes)
        m.graph.node.extend(existing)
        onnx.save(m, dst_path)
        print(
            f"Built {dst_path}: {os.path.getsize(dst_path)/1048576:.2f} MiB "
            f"(folded + compressed {len(target_inits)} tensors: "
            f"{orig_bytes/1048576:.1f} -> {comp_bytes/1048576:.1f} MiB)",
            flush=True,
        )
    finally:
        if os.path.exists(folded_path):
            os.remove(folded_path)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("src", help="Path to reassembled FP32 eliaa.onnx")
    ap.add_argument("dst", help="Output path for eliaa_fp16w_f32.onnx")
    args = ap.parse_args()
    build_fp16w(args.src, args.dst)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
