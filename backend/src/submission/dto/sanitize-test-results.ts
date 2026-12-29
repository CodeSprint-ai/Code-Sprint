/** Public API representation; never expose Judge0 tokens or hidden testcase values. */
export function sanitizeTestResults(results: unknown) {
  if (!Array.isArray(results)) return undefined;

  return results.map(result => {
    const visible = result?.isHidden === false;
    return {
      input: visible ? result.input : {},
      expected: visible ? result.expected : null,
      got: visible ? result.got : null,
      verdict: result?.verdict,
      time: result?.time,
      memory: result?.memory,
      token: '',
      isHidden: !visible,
    };
  });
}
