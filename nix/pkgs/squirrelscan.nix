{
  lib,
  stdenvNoCC,
  fetchurl,
  autoPatchelfHook,
}:

let
  version = "0.0.199";
  sources = {
    x86_64-linux = {
      target = "linux-x64";
      sha256 = "457243be2a41e28f733b69a3a4f0880bc5ae8cc104ed57b9989954521cd519d0";
    };
    aarch64-linux = {
      target = "linux-arm64";
      sha256 = "9f9bd7dad8100d116bf4ed5684ee924c92a285391bba9db45c594eb87df58df1";
    };
    x86_64-darwin = {
      target = "darwin-x64";
      sha256 = "ea24e602c6bd09a4b7c9b43e090936d64aac1c18264b966ce5b5f965503afa00";
    };
    aarch64-darwin = {
      target = "darwin-arm64";
      sha256 = "d2b1da3d199bc2e2b79d75d97ed28ec60360e7966606f26185d9d9e37a16f05b";
    };
  };
  source = sources.${stdenvNoCC.hostPlatform.system};
in
stdenvNoCC.mkDerivation {
  pname = "squirrelscan";
  inherit version;

  src = fetchurl {
    url = "https://github.com/squirrelscan/squirrelscan/releases/download/v${version}/squirrel-${version}-${source.target}";
    inherit (source) sha256;
  };
  dontUnpack = true;
  # stripping removes the program that this binary carries at its end.
  dontStrip = true;
  nativeBuildInputs = lib.optionals stdenvNoCC.hostPlatform.isLinux [ autoPatchelfHook ];

  installPhase = ''
    runHook preInstall
    install -Dm755 $src $out/bin/squirrel
    runHook postInstall
  '';

  meta = {
    mainProgram = "squirrel";
    platforms = lib.attrNames sources;
  };
}
