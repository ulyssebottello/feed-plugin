/**
 * Where a session runs, for Feed. The repo is its main folder, the same from any of its worktrees,
 * so a call brought from a worktree still belongs to the repo: the CPO sees the project's name, and
 * a session opened anywhere in the repo takes the call over once the one that brought it is gone.
 * The worktree and the branch are said too, so that session knows where the work was.
 */
import { execFileSync } from 'node:child_process';
import { basename, dirname } from 'node:path';

const git = (cwd, ...args) => {
  try {
    return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null;
  } catch {
    return null;
  }
};

/** `root`: the repo's main folder. `here`: the worktree this runs in. `branch`: its branch, if on one. Outside git: the folder. */
export function repoOf(cwd = process.cwd()) {
  const here = git(cwd, 'rev-parse', '--show-toplevel') ?? cwd;
  // The main worktree's .git, from any worktree: its folder is the repo. A submodule's lives
  // elsewhere (.git/modules/…): it stays where it is.
  const common = git(cwd, 'rev-parse', '--path-format=absolute', '--git-common-dir');
  const root = common && basename(common) === '.git' ? dirname(common) : here;
  const branch = git(cwd, 'rev-parse', '--abbrev-ref', 'HEAD');
  return { root, here, branch: branch && branch !== 'HEAD' ? branch : null };
}
