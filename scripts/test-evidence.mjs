export function caseResults(catalog, events) {
  return catalog.cases.map((c) => {
    const common = {
      id: c.id,
      title: c.title,
      priority: c.priority,
      method: c.method,
    };
    if (c.method !== "automated")
      return {
        ...common,
        status: c.method === "blocked" ? "BLOCKED" : "NOT_RUN",
        reason: c.blocker || "Bu çalışmada manuel yürütme kanıtı yok.",
        tests: [],
      };
    const matches = events.filter(
      (e) =>
        e.file === c.automation.file &&
        (c.automation.names
          ? c.automation.names.includes(e.name)
          : e.name.startsWith(c.id + " ")),
    );
    const expected = c.automation.names?.length ?? 1;
    if (!matches.length)
      return {
        ...common,
        status: "NOT_RUN",
        reason: "Eşleşen test olayı bulunamadı.",
        tests: [],
      };
    if (matches.some((e) => e.status === "FAILED"))
      return { ...common, status: "FAILED", tests: matches };
    if (
      matches.length !== expected ||
      new Set(matches.map((e) => e.name)).size !== expected ||
      matches.some((e) => e.status !== "PASSED")
    )
      return {
        ...common,
        status: "INCONCLUSIVE",
        reason: "Eşleşme eksik/tekrarlı veya test atlanmış.",
        tests: matches,
      };
    return { ...common, status: "PASSED", tests: matches };
  });
}
export function automatedRunStatus({
  exitCode,
  summary,
  cases,
  inputsUnchanged,
  artifactsPresent,
}) {
  if (
    exitCode !== 0 ||
    summary?.counts?.failed > 0 ||
    cases.some((c) => c.status === "FAILED")
  )
    return "FAILED";
  if (
    !inputsUnchanged ||
    !artifactsPresent ||
    !summary?.counts?.tests ||
    summary.counts.skipped ||
    summary.counts.todo ||
    summary.counts.cancelled ||
    cases.some((c) => c.method === "automated" && c.status !== "PASSED")
  )
    return "INCONCLUSIVE";
  return "PASSED";
}
