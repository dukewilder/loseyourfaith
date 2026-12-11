"""Exports potion-base-4M (MIT licence, minishlab) as a small int8 table for on-device matching of typed answers."""
import json, numpy as np, sys
from model2vec import StaticModel
m = StaticModel.from_pretrained('minishlab/potion-base-4M')
E = m.embedding.astype(np.float32)
vocab = [None] * E.shape[0]
for t, i in json.loads(m.tokenizer.to_str())['model']['vocab'].items(): vocab[i] = t
keep = [i for i, t in enumerate(vocab) if i == 1 or (all(ord(c) < 128 for c in t) and not t.startswith('[unused'))]
keep = [i for i in keep if vocab[i] not in ('[PAD]', '[CLS]', '[SEP]', '[MASK]')]
V = [vocab[i] for i in keep]; X = E[keep]
scale = np.abs(X).max(axis=1) / 127.0; scale[scale == 0] = 1
Q = np.clip(np.round(X / scale[:, None]), -127, 127).astype(np.int8)
out = sys.argv[1]
open(out + '/vocab.txt', 'w').write('\n'.join(V))
with open(out + '/emb.bin', 'wb') as f:
    f.write(np.array([len(V), X.shape[1]], dtype='<u4').tobytes()); f.write(scale.astype('<f4').tobytes()); f.write(Q.tobytes())
print(len(V), X.shape[1], 'unk at', V.index('[UNK]'))
