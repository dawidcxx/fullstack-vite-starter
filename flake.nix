{
  inputs = {
    flake-utils.url = "github:numtide/flake-utils";
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  };

  outputs =
    inputs:
    inputs.flake-utils.lib.eachDefaultSystem (
      system:
      let
        pkgs = (import (inputs.nixpkgs) { inherit system; });
        script = name: pkgs.writeShellScriptBin name (builtins.readFile ./scripts/nix/${name});

        # Drop this override once the pinned nixpkgs provides Bun 1.5 or later.
        bun = pkgs.bun.overrideAttrs (finalAttrs: previousAttrs:
          let
            release = archive: hash: pkgs.fetchurl {
              url = "https://github.com/oven-sh/bun/releases/download/bun-v${finalAttrs.version}/${archive}.zip";
              sha256 = hash;
            };
            sources = {
              aarch64-darwin = release "bun-darwin-aarch64" "f194c2c97c18cf3b1e55b5be86bcc6f31d8fb614e196da266986df44027e6e67";
              aarch64-linux = release "bun-linux-aarch64" "24f0230bcb70747cf48920197a22ba4e057d67636381a3a764b6a77f7062f159";
              x86_64-linux = release "bun-linux-x64-baseline" "95e57eecbe15d4570b0353bad0e9eee33656c8a4e533aee867781adbe2da701d";
            };
          in
          {
            version = "1.5.0";
            src = sources.${system} or (throw "Unsupported Bun system: ${system}");
            passthru = previousAttrs.passthru // { inherit sources; };
          });
      in
      {
        devShell = pkgs.mkShell {
          buildInputs =
            (with pkgs; [
              git
              zip

              # nix related
              nixpkgs-fmt
            ])
            ++ [ bun (script "build-image") ];
        };

      }
    );
}
