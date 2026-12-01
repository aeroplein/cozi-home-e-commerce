// Only test identity/outcome metadata is emitted; no request bodies or secrets.
export default async function* report(source) {
  for await (const event of source) {
    const data = event.data;
    if (["test:pass", "test:fail"].includes(event.type))
      yield JSON.stringify({
        type: "result",
        file: data.file,
        name: data.name,
        line: data.line,
        nesting: data.nesting,
        durationMs: data.details?.duration_ms,
        status: data.skip
          ? "SKIPPED"
          : data.todo
            ? "TODO"
            : event.type === "test:fail"
              ? "FAILED"
              : "PASSED",
      }) + "\n";
    if (event.type === "test:summary")
      yield JSON.stringify({
        type: "summary",
        file: data.file,
        counts: data.counts,
        durationMs: data.duration_ms,
      }) + "\n";
  }
}
