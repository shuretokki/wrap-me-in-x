pkgs:

# Add each tool of this project here. Pin the same tool in .config/mise.toml.
[
  pkgs.actionlint
  pkgs.copier
  pkgs.deadnix
  pkgs.git
  pkgs.gitleaks
  pkgs.just
  pkgs.just-lsp
  (pkgs.callPackage ./pkgs/just-shellcheck.nix { })
  pkgs.lychee
  pkgs.nixfmt
  pkgs.oasdiff
  pkgs.pinact
  pkgs.prek
  pkgs.python3
  pkgs.reuse
  pkgs.rumdl
  pkgs.shellcheck
  pkgs.statix
  pkgs.typos
  pkgs.uv
  pkgs.yamllint
  pkgs.zizmor
  (pkgs.callPackage ./pkgs/specscore.nix { })
  (pkgs.callPackage ./pkgs/squirrelscan.nix { })
  pkgs.beads
  pkgs.bun
  pkgs.coreutils
  pkgs.nodejs
  # Match upstream's tomli fix until nixpkgs-unstable includes it.
  (pkgs.semgrep.overrideAttrs (old: {
    pythonRelaxDeps = old.pythonRelaxDeps ++ [ "tomli" ];
  }))
]
