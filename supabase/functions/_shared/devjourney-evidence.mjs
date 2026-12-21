/** Public repository/CI evidence only. This does not prove a live deployment's revision or professional proficiency. */
export async function validateGithubRevision(repoUrl, jsonFetch) {
  const url = new URL(repoUrl);
  const parts = url.pathname.split('/').filter(Boolean);
  if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.username || url.password || url.port || url.search || url.hash || parts.length !== 2) {
    return failed('Use the root URL of a public GitHub repository.');
  }
  const owner = parts[0], repo = parts[1].replace(/\.git$/, '');
  if (!/^[a-zA-Z0-9_.-]+$/.test(owner) || !/^[a-zA-Z0-9_.-]+$/.test(repo)) return failed('Invalid repository URL.');
  const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const repository = await jsonFetch(base);
  if (!repository.response.ok || repository.data?.private !== false || !repository.data?.default_branch) {
    return failed('The public repository could not be verified.');
  }
  const branch = repository.data.default_branch;
  const revisionUrl = `${base}/commits/${encodeURIComponent(branch)}`;
  const head = await jsonFetch(revisionUrl);
  const sha = head.response.ok && typeof head.data?.sha === 'string' ? head.data.sha : null;
  if (!sha || !/^[a-f0-9]{40}$/i.test(sha)) return failed('The current default-branch commit could not be verified.');
  const ref = `?ref=${encodeURIComponent(sha)}`;
  const [readme, directory, history] = await Promise.all([
    jsonFetch(`${base}/readme${ref}`),
    jsonFetch(`${base}/contents/.github/workflows${ref}`),
    jsonFetch(`${base}/actions/runs?${new URLSearchParams({ head_sha: sha, branch, per_page: '100' })}`),
  ]);
  const paths = new Set(directory.response.ok && Array.isArray(directory.data)
    ? directory.data.filter(file => file?.type === 'file' && /^\.github\/workflows\/[^/]+\.ya?ml$/i.test(file.path)).map(file => file.path) : []);
  const runs = history.response.ok && Array.isArray(history.data?.workflow_runs) ? history.data.workflow_runs : [];
  const latest = new Map();
  for (const run of runs) {
    if (run.head_sha !== sha || run.head_branch !== branch || run.head_repository?.full_name?.toLowerCase() !== `${owner}/${repo}`.toLowerCase() || !paths.has(run.path) || !Number.isSafeInteger(run.id)) continue;
    const previous = latest.get(run.path);
    if (!previous || run.id > previous.id || (run.id === previous.id && (run.run_attempt || 1) > (previous.run_attempt || 1))) latest.set(run.path, run);
  }
  const successful = [...latest.values()].find(run => run.status === 'completed' && run.conclusion === 'success' && isRunUrl(run.html_url, owner, repo, run.id));
  // A branch can move while GitHub evidence is being fetched. Fail closed rather than certify a mixed revision.
  const current = await jsonFetch(revisionUrl);
  const unchanged = current.response.ok && current.data?.sha === sha;
  return {
    checks: [
      { ok: true, label: 'Public GitHub repository', detail: `${owner}/${repo}` },
      { ok: unchanged, label: 'Current default-branch commit', detail: unchanged ? sha : 'The branch changed or could not be rechecked. Submit again.' },
      { ok: readme.response.ok && readme.data?.type === 'file' && readme.data?.size > 0, label: 'README.md', detail: `A non-empty README is required at ${sha}.` },
      { ok: paths.size > 0, label: 'GitHub Actions workflow', detail: 'A YAML workflow file is required at the same commit.' },
      { ok: Boolean(successful), label: 'Successful workflow run', detail: successful ? `Latest run of ${successful.path} passed for ${sha}.` : 'A current-commit default-branch workflow must finish successfully; older, fork or superseded runs do not qualify.' },
    ],
    runUrl: unchanged && successful ? successful.html_url : null,
    commit: unchanged ? sha : null,
    branch,
  };
}
function failed(detail) {
  return { checks: [{ ok: false, label: 'Public GitHub repository', detail }], runUrl: null, commit: null, branch: null };
}
function isRunUrl(value, owner, repo, id) {
  try {
    const url = new URL(value);
    return url.origin === 'https://github.com' && !url.username && !url.password && !url.search && !url.hash
      && url.pathname.toLowerCase() === `/${owner}/${repo}/actions/runs/${id}`.toLowerCase();
  } catch { return false; }
}

/** HTTP reachability is separate from deployed-revision evidence. */
export function publishedPageCheck(response) {
  const contentType = response.headers.get('Content-Type') || '';
  const ok = response.status >= 200 && response.status < 300
    && response.status !== 204 && response.status !== 205
    && /^(text\/html|application\/xhtml\+xml)(?:;|$)/i.test(contentType);
  return { ok, label: 'Published URL', detail: ok
    ? `HTML page responded with HTTP ${response.status}; deployed commit is not verified.`
    : 'Use a directly reachable HTTPS HTML page without a redirect.' };
}
