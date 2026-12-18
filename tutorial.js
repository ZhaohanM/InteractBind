(() => {
  const affinity = `from datasets import load_dataset

ds = load_dataset(
    "Zhaohan-Meng/InteractBind", "affinity", split="train"
)`;
  const examples = [
    {
      text: 'Install the Hugging Face datasets library, then load all 99,391 pairs. Each row contains a protein sequence, a ligand string and a docking-derived affinity score.',
      code: `${affinity}
row = ds[0]
print(len(ds), row["att_site"])
print(row["fasta"], row["smiles"], row["affinity"])`
    },
    {
      text: 'Find the structure shown above and decode its six interaction masks and their union. A 1 marks a contact. These positions use one-based mask indices, which can differ from PDB residue numbers.',
      code: `import json
${affinity}
idx = next(i for i, key in enumerate(ds["att_site"])
           if key == "7FWN_1_k12")
row = ds[idx]

for name, value in row.items():
    if name.endswith("_binding_site"):
        mask = json.loads(value)
        assert len(mask) == len(row["fasta"])
        sites = [i for i, bit in enumerate(mask, 1) if bit]
        print(name, sites)`
    },
    {
      text: 'Test generalisation to unfamiliar proteins. Choose a protein similarity threshold of 25%, 28%, 31% or 33%. Use the validation split for tuning and reserve the test split for final evaluation.',
      code: `from datasets import load_dataset

threshold = 25  # 25, 28, 31 or 33
splits = load_dataset(
    "Zhaohan-Meng/InteractBind", f"p_ood_{threshold}"
)
for split in ("train", "validation", "test"):
    print(split, len(splits[split]))`
    },
    {
      text: 'Compute BRHR@5 and the eligible pair count for a seeded random baseline. Replace the random scores with one model score per unpadded residue. Change the mask field to evaluate a single interaction type.',
      code: `import json
from random import Random
from datasets import load_dataset

test = load_dataset(
    "Zhaohan-Meng/InteractBind", "p_ood_25", split="test"
)

def brhr(rows, score, k=5, field="Overall_binding_site"):
    hits = eligible = 0
    for row in rows:
        mask = json.loads(row[field])
        if row["label"] != 1 or not any(mask):
            continue
        scores = score(row)
        assert len(scores) == len(mask) == len(row["fasta"])
        top = sorted(range(len(mask)), key=scores.__getitem__,
                     reverse=True)[:k]
        hits += any(mask[i] for i in top)
        eligible += 1
    return (hits / eligible if eligible else None), eligible

rng = Random(42)
def baseline(row):
    return [rng.random() for _ in row["fasta"]]

print(brhr(test, baseline))`
    }
  ];

  const steps = document.querySelectorAll('.steps button');
  const snippet = document.getElementById('snippet');
  const install = document.getElementById('install').closest('.terminal');
  const tokens = /#[^\n]*|f?"[^"\n]*"|\b(?:from|import|for|in|if|not|or|def|return|continue|assert|True|None|else)\b/g;

  function show(index) {
    steps.forEach((step, i) => step.setAttribute('aria-pressed', String(i === index)));
    install.hidden = index !== 0;
    const { text, code } = examples[index];
    document.getElementById('guide-text').textContent = text;
    snippet.replaceChildren();
    let end = 0;
    for (const match of code.matchAll(tokens)) {
      const span = document.createElement('span');
      span.textContent = match[0];
      span.className = match[0][0] === '#' ? 'comment' : match[0].includes('"') ? 'str' : 'kw';
      snippet.append(code.slice(end, match.index), span);
      end = match.index + match[0].length;
    }
    snippet.append(code.slice(end));
    snippet.scrollTo(0, 0);
  }
  steps.forEach((button, i) => button.addEventListener('click', () => show(i)));
  show(0);

  async function copy(source) {
    try {
      await navigator.clipboard.writeText(source.textContent);
      return true;
    } catch {
      // Plain HTTP and some embedded browsers do not expose the Clipboard API.
      const area = document.createElement('textarea');
      area.value = source.textContent;
      area.style.cssText = 'position:fixed;top:0;left:-9999px';
      const active = document.activeElement;
      document.body.append(area);
      area.select();
      try {
        if (document.execCommand('copy')) return true;
      } catch {
        // Leave the text selected for manual copying below.
      } finally {
        area.remove();
        active?.focus({ preventScroll: true });
      }
      const details = source.closest('details');
      if (details) details.open = true;
      window.getSelection()?.selectAllChildren(source);
      return false;
    }
  }

  document.querySelectorAll('[data-copy]').forEach(button => {
    const label = button.lastChild;
    const original = label.textContent;
    let timer;
    button.setAttribute('aria-live', 'polite');
    button.addEventListener('click', async () => {
      const ok = await copy(document.getElementById(button.dataset.copy));
      label.textContent = ok ? 'Copied!' : 'Text selected';
      clearTimeout(timer);
      timer = setTimeout(() => { label.textContent = original; }, 1700);
    });
  });
})();
