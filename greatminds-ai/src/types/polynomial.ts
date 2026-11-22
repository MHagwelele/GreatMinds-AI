// Bounded integer polynomials in single-letter, case-sensitive variables.
export function mathNotation(value: string) {
  return value.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, digits => '^' + [...digits].map(digit => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(digit)).join(''))
    .normalize('NFKC').trim()
    .replace(/[−–]/g, '-').replace(/[×·⋅]/g, '*')
    .replace(/\s*([+*/^()=\-])\s*/g, '$1')
    .replace(/(\d)\s+(?=[a-zA-Z])/g, '$1')
    .replace(/\s+/g, ' ');
}

type Polynomial = Map<string, bigint>;

export function polynomialKey(value: string): string | undefined {
  if (value.length > 160) return;
  const tokens = value.match(/\d+|[a-zA-Z]|[+*^()\-]/g) || [];
  if (tokens.length > 80 || tokens.join('') !== value || /\d{13}|[a-zA-Z]\d/.test(value)) return;
  let cursor = 0;

  function addTerm(result: Polynomial, variables: string, coefficient: bigint) {
    const total = (result.get(variables) ?? 0n) + coefficient;
    if (variables.length > 12 || result.size > 64) throw new Error('Polynomial limit');
    if (total === 0n) result.delete(variables);
    else result.set(variables, total);
  }

  function multiply(left: Polynomial, right: Polynomial): Polynomial {
    const result: Polynomial = new Map();
    for (const [a, x] of left) {
      for (const [b, y] of right) addTerm(result, [...a, ...b].sort().join(''), x * y);
    }
    return result;
  }

  function factor(): Polynomial {
    const token = tokens[cursor++];
    let result: Polynomial;
    if (token === '(') {
      result = sum();
      if (tokens[cursor++] !== ')') throw new Error('Unclosed group');
    } else if (/^\d+$/.test(token ?? '')) {
      result = new Map([['', BigInt(token)]]);
    } else if (/^[a-zA-Z]$/.test(token ?? '')) {
      result = new Map([[token, 1n]]);
    } else {
      throw new Error('Expected a factor');
    }

    if (tokens[cursor] === '^') {
      cursor++;
      const exponent = tokens[cursor++];
      if (!/^[1-6]$/.test(exponent ?? '')) throw new Error('Unsupported exponent');
      const base = result;
      for (let i = 1; i < Number(exponent); i++) result = multiply(result, base);
    }
    return result;
  }

  function product(): Polynomial {
    const negative = tokens[cursor] === '-';
    if (negative || tokens[cursor] === '+') cursor++;
    let result = factor();
    while (tokens[cursor] === '*' || /^[a-zA-Z(]$/.test(tokens[cursor] ?? '')) {
      if (tokens[cursor] === '*') cursor++;
      result = multiply(result, factor());
    }
    return negative ? multiply(new Map([['', -1n]]), result) : result;
  }

  function sum(): Polynomial {
    const result = product();
    while (tokens[cursor] === '+' || tokens[cursor] === '-') {
      for (const [variables, coefficient] of product()) addTerm(result, variables, coefficient);
    }
    return result;
  }

  try {
    const result = sum();
    if (cursor !== tokens.length) return;
    return [...result.keys()].sort().map(key => `${key}:${result.get(key)}`).join(',');
  } catch {
    return undefined;
  }
}
