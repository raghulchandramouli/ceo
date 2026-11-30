import { randomBytes } from "node:crypto";
import type { RenderConfig } from "./config.ts";
import { CliError } from "./log.ts";
import { renderJobCommand } from "./render-job-command.ts";
import type { RenderWorkload } from "./render-services.ts";

export const renderMinioCommand = "minio server --address 0.0.0.0:9000 /data";

export const renderMinioSecretNames = ["MINIO_ROOT_USER", "MINIO_ROOT_PASSWORD", "COS_STORAGE_SECRET_KEY"];

export function renderMinioWorkload(render: RenderConfig): RenderWorkload {
  return {
    name: "minio",
    source: render.source,
    dockerfile: "deploy/render-minio/Dockerfile",
    command: renderMinioCommand,
    type: "web_service",
    plan: render.storage.plan,
    health: "/minio/health/live",
    diskSizeGB: render.storage.diskSizeGB,
  };
}

export function renderMinioEnv(
  publicUrl: string,
  existing: Record<string, string>,
  saved: boolean,
): Record<string, string> {
  for (const key of renderMinioSecretNames)
    if (saved && !existing[key])
      throw new CliError(`Saved MinIO has no ${key}; restore its environment variable before deployment`);
  return {
    HOST: "0.0.0.0",
    PORT: "9000",
    MINIO_BROWSER: "off",
    MINIO_ROOT_USER: existing.MINIO_ROOT_USER ?? `cos-root-${randomBytes(12).toString("hex")}`,
    MINIO_ROOT_PASSWORD: existing.MINIO_ROOT_PASSWORD ?? randomBytes(32).toString("hex"),
    COS_STORAGE_SECRET_KEY: existing.COS_STORAGE_SECRET_KEY ?? randomBytes(32).toString("hex"),
    MINIO_API_STALE_UPLOADS_EXPIRY: "24h",
    MINIO_API_STALE_UPLOADS_CLEANUP_INTERVAL: "6h",
    MINIO_API_CORS_ALLOW_ORIGIN: publicUrl,
  };
}

const storagePolicy = {
  Version: "2012-10-17",
  Statement: [
    {
      Effect: "Allow",
      Action: [
        "s3:GetBucketLocation",
        "s3:ListBucket",
        "s3:ListBucketMultipartUploads",
        "s3:GetLifecycleConfiguration",
        "s3:PutLifecycleConfiguration",
      ],
      Resource: ["arn:aws:s3:::cos-storage"],
    },
    {
      Effect: "Allow",
      Action: [
        "s3:GetObject",
        "s3:PutObject",
        "s3:DeleteObject",
        "s3:AbortMultipartUpload",
        "s3:ListMultipartUploadParts",
      ],
      Resource: ["arn:aws:s3:::cos-storage/*"],
    },
  ],
};

export function renderMinioInitCommand(slug: string): string {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))
    throw new CliError("Render returned no valid private hostname for MinIO");
  const script = `set -eu
umask 077
: "\${MINIO_ROOT_USER:?MINIO_ROOT_USER is missing}"
: "\${MINIO_ROOT_PASSWORD:?MINIO_ROOT_PASSWORD is missing}"
: "\${COS_STORAGE_SECRET_KEY:?COS_STORAGE_SECRET_KEY is missing}"
carriage_return=$(printf '\\r')
line_feed='
'
require_single_line() {
  case "$2" in
    *"$carriage_return"*|*"$line_feed"*)
      printf 'MinIO initialization failed: %s must be one line\\n' "$1" >&2
      exit 1
      ;;
  esac
}
require_single_line MINIO_ROOT_USER "$MINIO_ROOT_USER"
require_single_line MINIO_ROOT_PASSWORD "$MINIO_ROOT_PASSWORD"
require_single_line COS_STORAGE_SECRET_KEY "$COS_STORAGE_SECRET_KEY"
if [ "$MINIO_ROOT_USER" = "cos-storage" ]; then
  printf 'MinIO root and COS users must be different\\n' >&2
  exit 1
fi
mc_config=$(mktemp -d /tmp/cos-minio.XXXXXX)
trap 'rm -rf "$mc_config"' EXIT
trap 'exit 1' HUP INT TERM
unset MC_HOST_cos MC_CONFIG_ENV_FILE
mc_quiet() { timeout -s TERM -k 5 30 mc --config-dir "$mc_config" --no-color "$@" >/dev/null; }
run_mc() {
  operation=$1
  shift
  if mc_quiet "$@"; then return; else status=$?; fi
  printf 'MinIO initialization failed: %s (exit %s)\\n' "$operation" "$status" >&2
  exit "$status"
}
printf '%s\\n%s\\n' "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" | run_mc 'root connection' alias set cos http://${slug}:9000 --api S3v4 --path on
run_mc 'readiness check' ready cos
run_mc 'bucket creation' mb --ignore-existing cos/cos-storage
run_mc 'private bucket access' anonymous set none cos/cos-storage
cat >"$mc_config/policy.json" <<'COS_MINIO_POLICY'
${JSON.stringify(storagePolicy)}
COS_MINIO_POLICY
run_mc 'storage policy' admin policy create cos cos-storage "$mc_config/policy.json"
printf '%s\\n' "$COS_STORAGE_SECRET_KEY" | run_mc 'storage user' admin user add cos cos-storage
if ! mc_quiet admin policy attach cos cos-storage --user cos-storage; then
  run_mc 'storage policy detachment' admin policy detach cos cos-storage --user cos-storage
  run_mc 'storage policy attachment' admin policy attach cos cos-storage --user cos-storage
fi
printf 'MinIO storage is ready\\n'
`;
  return renderJobCommand(script, "timeout -s TERM -k 10 120 /bin/sh");
}
