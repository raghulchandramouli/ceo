{{- define "cos.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" -}}
{{- end -}}

{{- define "cos.fullname" -}}
{{- if .Values.fullnameOverride -}}
{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" -}}
{{- else -}}
{{- $name := default .Chart.Name .Values.nameOverride -}}
{{- if contains $name .Release.Name -}}
{{- .Release.Name | trunc 63 | trimSuffix "-" -}}
{{- else -}}
{{- printf "%s-%s" .Release.Name $name | trunc 63 | trimSuffix "-" -}}
{{- end -}}
{{- end -}}
{{- end -}}

{{- define "cos.selectorLabels" -}}
app.kubernetes.io/name: {{ include "cos.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end -}}

{{- define "cos.hasSecretEnv" -}}
{{- $found := "" -}}
{{- range $k, $v := .Values.secretEnv -}}
{{- if $v }}{{ $found = "1" }}{{ end -}}
{{- end -}}
{{- $found -}}
{{- end -}}

{{- define "cos.labels" -}}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{ include "cos.selectorLabels" . }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- if .Chart.AppVersion }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
{{- end }}
{{- range $key, $value := .Values.additionalLabels }}
{{- if has $key (list "helm.sh/chart" "app.kubernetes.io/name" "app.kubernetes.io/instance" "app.kubernetes.io/managed-by" "app.kubernetes.io/version" "app.kubernetes.io/component") }}
{{- fail (printf "additionalLabels cannot override chart-owned label %s" $key) }}
{{- end }}
{{- if not (kindIs "string" $value) }}
{{- fail (printf "additionalLabels value for %s must be a string" $key) }}
{{- end }}
{{ $key | quote }}: {{ $value | quote }}
{{- end }}
{{- end -}}

{{- define "cos.serviceAccountName" -}}
{{- if .Values.serviceAccount.create -}}
{{- default (include "cos.fullname" .) .Values.serviceAccount.name -}}
{{- else -}}
{{- default "default" .Values.serviceAccount.name -}}
{{- end -}}
{{- end -}}

{{- define "cos.image" -}}
{{- if .service.imageRef -}}
{{- .service.imageRef -}}
{{- else -}}
{{- $tag := .service.tag | default .root.Values.image.tag -}}
{{- if not $tag -}}
{{- fail (printf "Set services.%s.imageRef (full tag or digest reference) or image.tag to images built from this checkout; see deploy/helm/README.md" .name) -}}
{{- end -}}
{{- printf "%s%s%s:%s" .root.Values.image.repository (.root.Values.image.separator | default "/") .service.image $tag -}}
{{- end -}}
{{- end -}}
