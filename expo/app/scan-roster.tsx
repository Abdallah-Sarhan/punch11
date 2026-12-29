import * as DocumentPicker from "expo-document-picker";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Toggle } from "@/components/native";
import { T } from "@/components/T";
import { Button } from "@/components/ui/Button";
import { GlassButton } from "@/components/ui/GlassButton";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import {
  analyzeScheduleImage,
  confirmSchedule,
  createScheduleUpload,
  registerScheduleImage,
} from "@/lib/api.gen";
import { success, tick } from "@/lib/haptics";
import { clock, longDate, useT } from "@/lib/i18n";
import { templateLabel } from "@/lib/labels";
import { numeric, readable } from "@/lib/layout";
import { isBackendAvailable } from "@/lib/lovable-api";
import { dayFromKey, isWorkingKind } from "@/lib/plan";
import { recognizeTextOnDevice } from "@/lib/ocr";
import { parseRoster, rosterDates } from "@/lib/roster";
import {
  ALLOWED_UPLOAD_TYPES,
  MAX_UPLOAD_BYTES,
  buildConfirmPayload,
  extractedDaysToReview,
  formatTimeMinutes,
  inferUploadMeta,
  isLowConfidence,
  matchEmployeeIndex,
  parseTimeMinutes,
  reviewRowsToPlans,
  scanErrorKind,
  type ExtractedEmployee,
  type KnownCode,
  type ReviewRow,
  type UploadContentType,
} from "@/lib/scan";
import { app, useApp } from "@/lib/store";
import { signIn, useSession } from "@/lib/supabase-auth";
import { symbolProps } from "@/lib/symbols";
import { hairline, useThemeColors } from "@/lib/theme";

interface PickedFile {
  uri: string;
  filename: string;
  contentType: UploadContentType;
  size: number;
}

type Stage = "idle" | "uploading" | "analyzing" | "error";
type Step = "pick" | "select" | "review" | "done";

const hasSupabaseConfig = () =>
  Boolean(process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

const clockOf = (minutes: number): number => {
  const d = new Date();
  d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return d.getTime();
};

const formatSize = (bytes: number): string => {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

function SignInCard({ onSignedIn }: { onSignedIn: () => void }) {
  const c = useThemeColors();
  const { t } = useT();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy || !email.trim() || !password) return;
    setBusy(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
      success();
      onSignedIn();
    } catch {
      setError(t.scanSignInError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="mt-group gap-item rounded-card bg-card p-inset">
      <T className="font-semibold">{t.scanSignInTitle}</T>
      <T className="text-[15px] text-muted-foreground">{t.scanSignInBody}</T>
      <Input
        value={email}
        onChangeText={setEmail}
        placeholder={t.scanEmail}
        accessibilityLabel={t.scanEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <Input
        value={password}
        onChangeText={setPassword}
        placeholder={t.scanPassword}
        accessibilityLabel={t.scanPassword}
        secureTextEntry
        autoCapitalize="none"
        textContentType="password"
      />
      {error ? (
        <T className="text-[14px]" style={{ color: c.destructive }}>
          {error}
        </T>
      ) : null}
      <Button disabled={busy || !email.trim() || !password} onPress={submit}>
        {busy ? t.scanSignInBusy : t.scanSignInBtn}
      </Button>
    </View>
  );
}

/**
 * Only mounted when Supabase env vars are present so offline/preview builds
 * without a Supabase client never crash while opening the scan screen.
 */
function AuthAwareScanScreen() {
  const { session } = useSession();
  return <ScanRosterBody signedIn={Boolean(session)} backendReady={isBackendAvailable()} />;
}

/**
 * Photographing or picking a shift schedule image/PDF, extracting shifts through
 * the backend AI analysis endpoint, reviewing each day, and saving into the planner.
 */
export default function ScanRosterScreen() {
  if (isBackendAvailable() && hasSupabaseConfig()) return <AuthAwareScanScreen />;
  return <ScanRosterBody signedIn={false} backendReady={false} />;
}

function ScanRosterBody({ signedIn, backendReady }: { signedIn: boolean; backendReady: boolean }) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { t, lang, dir } = useT();
  const { templates, profile } = useApp();
  const line = { borderTopWidth: hairline, borderColor: c.border };

  const [step, setStep] = useState<Step>("pick");
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState<string | null>(null);
  const [imageId, setImageId] = useState<string | null>(null);

  const [employees, setEmployees] = useState<ExtractedEmployee[]>([]);
  const [knownCodes, setKnownCodes] = useState<KnownCode[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [expandedDate, setExpandedDate] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedCounts, setSavedCounts] = useState<{ shifts: number; offs: number }>({ shifts: 0, offs: 0 });
  const [timeDrafts, setTimeDrafts] = useState<Record<string, { start: string; end: string }>>({});

  const resetAll = () => {
    setStep("pick");
    setPicked(null);
    setStage("idle");
    setError(null);
    setImageId(null);
    setEmployees([]);
    setKnownCodes([]);
    setSelectedIndex(null);
    setRows([]);
    setExpandedDate(null);
    setTimeDrafts({});
  };

  const applySelection = (asset: { uri: string; filename?: string | null; mimeType?: string | null; size?: number | null }) => {
    const meta = inferUploadMeta({
      filename: asset.filename,
      mimeType: asset.mimeType,
      size: asset.size,
    });
    if (!meta.ok) {
      setError(meta.reason === "size" ? t.scanErrorSize : t.scanErrorType);
      return;
    }
    setError(null);
    setImageId(null);
    setStage("idle");
    setPicked({ uri: asset.uri, ...meta });
  };

  const takePhoto = async () => {
    tick();
    setError(null);
    if (Platform.OS === "web") {
      // On web browsers without native camera APIs, image picker falls back safely.
    }
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setError(t.scanCameraDenied);
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.85,
        allowsEditing: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      applySelection({
        uri: asset.uri,
        filename: asset.fileName ?? "schedule.jpg",
        mimeType: asset.mimeType ?? "image/jpeg",
        size: asset.fileSize ?? 0,
      });
    } catch {
      setError(t.scanCameraUnavailable);
    }
  };

  const choosePhoto = async () => {
    tick();
    setError(null);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setError(t.scanPhotosDenied);
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.85,
        allowsEditing: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      applySelection({
        uri: asset.uri,
        filename: asset.fileName ?? "schedule.jpg",
        mimeType: asset.mimeType ?? "image/jpeg",
        size: asset.fileSize ?? 0,
      });
    } catch {
      setError(t.scanErrorGeneric);
    }
  };

  const choosePdf = async () => {
    tick();
    setError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [...ALLOWED_UPLOAD_TYPES],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      applySelection({
        uri: asset.uri,
        filename: asset.name,
        mimeType: asset.mimeType,
        size: asset.size ?? 0,
      });
    } catch {
      setError(t.scanErrorGeneric);
    }
  };

  const extract = async () => {
    if (!picked || stage === "uploading" || stage === "analyzing") return;
    if (!backendReady) {
      setError(t.scanErrorBackend);
      return;
    }
    if (!signedIn) {
      setError(t.scanErrorAuth);
      return;
    }

    setError(null);
    let currentImageId = imageId;
    try {
      if (!currentImageId) {
        setStage("uploading");
        const localRes = await fetch(picked.uri);
        const blob = await localRes.blob();
        const size = picked.size > 0 ? picked.size : blob.size;
        if (size <= 0) {
          setStage("error");
          setError(t.scanErrorGeneric);
          return;
        }
        if (size > MAX_UPLOAD_BYTES) {
          setStage("error");
          setError(t.scanErrorSize);
          return;
        }

        const upload = await createScheduleUpload({
          filename: picked.filename,
          contentType: picked.contentType,
          size,
        });

        const putRes = await fetch(upload.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": picked.contentType },
          body: blob,
        });
        if (!putRes.ok) throw new Error(`Upload failed (${putRes.status})`);

        const registered = await registerScheduleImage({
          path: upload.path,
          filename: picked.filename,
        });
        currentImageId = registered.imageId;
        setImageId(currentImageId);
      }

      setStage("analyzing");
      const analysis = await analyzeScheduleImage({ id: currentImageId });
      setKnownCodes(analysis.knownCodes);
      setEmployees(analysis.employees);

      if (analysis.employees.length === 0) {
        setStage("idle");
        setError(t.scanNoEmployees);
        return;
      }

      const matched = matchEmployeeIndex(analysis.employees, profile);
      setSelectedIndex(matched);
      setStage("idle");
      success();
      setStep("select");
    } catch (caught) {
      setStage("error");
      const kind = scanErrorKind(caught);
      setError(
        kind === "backend"
          ? t.scanErrorBackend
          : kind === "auth"
            ? t.scanErrorAuth
            : kind === "tooLarge"
              ? t.scanErrorSize
              : kind === "unreadable"
                ? t.scanErrorUnreadable
                : t.scanErrorGeneric,
      );
    }
  };

  const readOnDevice = async () => {
    if (!picked || !picked.contentType.startsWith("image/") || busy) return;
    tick();
    setError(null);
    setStage("analyzing");
    const result = await recognizeTextOnDevice(picked.uri, { rtl: dir === "rtl" });
    if (!result.ok) {
      setStage("idle");
      setError(
        result.reason === "unavailable"
          ? t.scanOnDeviceUnavailable
          : result.reason === "empty"
            ? t.scanOnDeviceEmpty
            : t.scanErrorGeneric,
      );
      return;
    }
    const table = parseRoster(result.text);
    if (!table) {
      setStage("idle");
      setError(t.scanOnDeviceEmpty);
      return;
    }
    const dates = rosterDates(table, new Date());
    const parsedEmployees: ExtractedEmployee[] = table.names.map((name, rowIdx) => ({
      name,
      identifier: null,
      days: (table.cells[rowIdx] ?? [])
        .map((code, colIdx) => ({
          date: dates[colIdx] ?? "",
          code: code.trim(),
          confidence: null,
        }))
        .filter((d) => d.date && d.code),
    })).filter((e) => e.days.length > 0);

    if (parsedEmployees.length === 0) {
      setStage("idle");
      setError(t.scanOnDeviceEmpty);
      return;
    }

    setKnownCodes([]);
    setImageId(null);
    setEmployees(parsedEmployees);
    setSelectedIndex(matchEmployeeIndex(parsedEmployees, profile));
    setStage("idle");
    success();
    setStep("select");
  };

  const openReview = (index: number) => {
    const employee = employees[index];
    if (!employee) return;
    tick();
    setSelectedIndex(index);
    const nextRows = extractedDaysToReview(employee.days, knownCodes, templates);
    setRows(nextRows);
    const drafts: Record<string, { start: string; end: string }> = {};
    for (const row of nextRows) {
      const tpl = templates.find((x) => x.id === row.templateId);
      drafts[row.date] = {
        start: formatTimeMinutes(row.start ?? tpl?.start ?? 8 * 60),
        end: formatTimeMinutes(row.end ?? tpl?.end ?? 16 * 60),
      };
    }
    setTimeDrafts(drafts);
    setExpandedDate(null);
    setStep("review");
  };

  const updateRow = (date: string, patch: Partial<ReviewRow>) => {
    setRows((prev) => prev.map((row) => (row.date === date ? { ...row, ...patch } : row)));
  };

  const removeRow = (date: string) => {
    tick();
    setRows((prev) => prev.filter((row) => row.date !== date));
    if (expandedDate === date) setExpandedDate(null);
  };

  const updateTime = (date: string, field: "start" | "end", text: string) => {
    setTimeDrafts((prev) => ({
      ...prev,
      [date]: { start: prev[date]?.start ?? "08:00", end: prev[date]?.end ?? "16:00", [field]: text },
    }));
    const minutes = parseTimeMinutes(text);
    if (minutes !== null) updateRow(date, { [field]: minutes });
  };

  const save = async () => {
    if (saving || rows.length === 0) return;
    setSaving(true);
    try {
      const planned = reviewRowsToPlans(rows, templates);
      for (const entry of planned) app.setPlan(entry.key, entry.plan);

      const offs = rows.filter((r) => r.off).length;
      const shifts = rows.length - offs;

      if (signedIn && backendReady && imageId) {
        try {
          const employeeName =
            selectedIndex !== null ? (employees[selectedIndex]?.name ?? profile.name) : profile.name;
          await confirmSchedule(buildConfirmPayload(imageId, employeeName, rows, knownCodes, templates));
        } catch {
          toast.show({ message: t.scanSyncFailed });
        }
      }

      success();
      setSavedCounts({ shifts, offs });
      setStep("done");
    } finally {
      setSaving(false);
    }
  };

  const busy = stage === "uploading" || stage === "analyzing";

  return (
    <View style={{ flex: 1, direction: dir, backgroundColor: c.background }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[readable, { padding: 20, paddingBottom: insets.bottom + 32 }]}
      >
        {step === "pick" ? (
          <>
            <T className="text-[15px] text-muted-foreground">{t.scanBody}</T>

            {!picked ? (
              <View className="mt-group gap-stack">
                <View className="flex-row gap-stack">
                  <Pressable
                    accessibilityRole="button"
                    onPress={takePhoto}
                    className="flex-1 items-center gap-stack rounded-card bg-card p-inset active:opacity-70"
                  >
                    <SymbolView {...symbolProps("camera")} size={30} tintColor={c.primary} />
                    <T className="text-center font-semibold">{t.scanTakePhoto}</T>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={choosePhoto}
                    className="flex-1 items-center gap-stack rounded-card bg-card p-inset active:opacity-70"
                  >
                    <SymbolView {...symbolProps("photo.on.rectangle")} size={30} tintColor={c.primary} />
                    <T className="text-center font-semibold">{t.scanChoosePhoto}</T>
                  </Pressable>
                </View>

                <Pressable
                  accessibilityRole="button"
                  onPress={choosePdf}
                  className="min-h-[52px] flex-row items-center justify-center gap-item rounded-card bg-card px-inset active:opacity-70"
                >
                  <SymbolView {...symbolProps("doc.text")} size={20} tintColor={c.primary} />
                  <T className="font-semibold text-primary">{t.scanChooseFile}</T>
                </Pressable>

                <View className="rounded-card bg-card p-inset">
                  <T className="text-[14px] text-muted-foreground">{t.scanTip}</T>
                </View>
              </View>
            ) : (
              <View className="mt-group gap-item rounded-card bg-card p-inset">
                {picked.contentType.startsWith("image/") ? (
                  <Image
                    source={{ uri: picked.uri }}
                    style={{ width: "100%", height: 260, borderRadius: 12, backgroundColor: c.muted }}
                    contentFit="contain"
                  />
                ) : (
                  <View className="items-center gap-stack rounded-control p-inset" style={{ backgroundColor: c.muted }}>
                    <SymbolView {...symbolProps("doc.text")} size={32} tintColor={c.primary} />
                    <T className="font-semibold" numberOfLines={1}>
                      {picked.filename}
                    </T>
                    <T className="text-[13px] text-muted-foreground">
                      {t.scanFilePdf}
                      {picked.size ? ` · ${formatSize(picked.size)}` : ""}
                    </T>
                  </View>
                )}

                {busy ? (
                  <View className="items-center gap-stack py-stack">
                    <ActivityIndicator color={c.primary} />
                    <T className="text-[15px] text-muted-foreground">
                      {stage === "uploading" ? t.scanUploading : t.scanAnalyzing}
                    </T>
                  </View>
                ) : (
                  <>
                    {picked.contentType.startsWith("image/") ? (
                      <>
                        <Button variant="tinted" onPress={readOnDevice}>
                          {t.scanReadOnDevice}
                        </Button>
                        <T className="text-center text-[13px] text-muted-foreground">{t.scanOnDeviceHint}</T>
                      </>
                    ) : null}
                    <GlassButton
                      label={stage === "error" ? t.scanRetry : t.scanExtract}
                      onPress={extract}
                      prominent
                      fullWidth
                      tint={c.action}
                    />
                    <Button variant="ghost" onPress={resetAll}>
                      {t.scanRetake}
                    </Button>
                  </>
                )}
              </View>
            )}

            {error ? (
              <View className="mt-group flex-row items-start gap-item rounded-card p-inset" style={{ backgroundColor: c.card }}>
                <SymbolView {...symbolProps("exclamationmark.triangle")} size={20} tintColor={c.destructive} />
                <T className="flex-1 text-[14px]" style={{ color: c.destructive }}>
                  {error}
                </T>
              </View>
            ) : null}

            {backendReady && !signedIn ? (
              <SignInCard onSignedIn={() => setError(null)} />
            ) : null}

            {!backendReady ? (
              <View className="mt-group rounded-card bg-card p-inset">
                <T className="text-[14px] text-muted-foreground">{t.scanErrorBackend}</T>
              </View>
            ) : null}

            <View className="mt-group">
              <Button variant="tinted" onPress={() => router.push("/roster")}>
                {t.scanOrPaste}
              </Button>
            </View>
          </>
        ) : null}

        {step === "select" ? (
          <>
            <T className="text-[15px] text-muted-foreground">
              {t.scanFoundEmployees(employees.length)} {t.scanPickBody}
            </T>
            <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.scanPickTitle}</T>
            <View className="rounded-card bg-card px-inset">
              {employees.map((employee, i) => {
                const selected = selectedIndex === i;
                return (
                  <Pressable
                    key={`${employee.name}-${employee.identifier ?? i}`}
                    accessibilityRole="button"
                    onPress={() => openReview(i)}
                    className="min-h-[60px] flex-row items-center gap-item py-2 active:opacity-60"
                    style={i ? line : undefined}
                  >
                    <SymbolView {...symbolProps("person.circle")} size={24} tintColor={selected ? c.primary : c.mutedForeground} />
                    <View className="flex-1">
                      <T className="font-semibold" style={{ color: selected ? c.primary : c.foreground }}>
                        {employee.name}
                      </T>
                      <T className="text-[14px] text-muted-foreground">
                        {employee.identifier ? `#${employee.identifier} · ` : ""}
                        {t.scanDaysDetected(employee.days.length)}
                      </T>
                    </View>
                    <T className="text-[17px] text-muted-foreground">{dir === "rtl" ? "‹" : "›"}</T>
                  </Pressable>
                );
              })}
            </View>
            <View className="mt-group">
              <Button variant="ghost" onPress={resetAll}>
                {t.scanAnother}
              </Button>
            </View>
          </>
        ) : null}

        {step === "review" ? (
          <>
            <T className="text-[15px] text-muted-foreground">{t.scanReviewBody}</T>
            <T className="mb-stack mt-group text-[13px] text-muted-foreground">{t.scanReviewTitle}</T>
            <View className="rounded-card bg-card px-inset">
              {rows.map((row, i) => {
                const tpl = templates.find((x) => x.id === row.templateId);
                const label = row.off
                  ? tpl && !isWorkingKind(tpl.kind)
                    ? templateLabel(tpl, t.kind)
                    : t.scanDayOff
                  : tpl
                    ? templateLabel(tpl, t.kind)
                    : row.code;
                const hoursText =
                  !row.off && (row.start !== undefined && row.end !== undefined)
                    ? `${clock(clockOf(row.start))} – ${clock(clockOf(row.end))}`
                    : !row.off && tpl && isWorkingKind(tpl.kind)
                      ? `${clock(clockOf(tpl.start))} – ${clock(clockOf(tpl.end))}`
                      : "";
                const expanded = expandedDate === row.date;
                const warn = !row.matchedKnown || isLowConfidence(row.confidence);

                return (
                  <View key={row.date} style={i ? line : undefined}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ expanded }}
                      onPress={() => {
                        tick();
                        setExpandedDate(expanded ? null : row.date);
                      }}
                      className="min-h-[64px] flex-row items-center gap-item py-2 active:opacity-60"
                    >
                      <View className="flex-1">
                        <T className="font-semibold">{longDate(dayFromKey(row.date).getTime(), lang)}</T>
                        <T className="text-[14px] text-muted-foreground" style={numeric}>
                          {label}
                          {hoursText ? ` · ${hoursText}` : ""}
                          {row.code ? ` (${row.code})` : ""}
                        </T>
                        {warn ? (
                          <T className="text-[13px]" style={{ color: c.destructive }}>
                            {!row.matchedKnown ? t.scanUnknownCode : t.scanLowConfidence}
                          </T>
                        ) : null}
                      </View>
                      <T className="text-[15px] font-semibold text-primary">{t.change}</T>
                    </Pressable>

                    {expanded ? (
                      <View className="gap-stack pb-inset">
                        <Input
                          value={row.code}
                          onChangeText={(text) => updateRow(row.date, { code: text })}
                          placeholder={t.scanCodeLabel}
                          accessibilityLabel={t.scanCodeLabel}
                        />
                        <Toggle
                          label={t.scanDayOff}
                          value={row.off}
                          onChange={(off) => {
                            if (off) {
                              updateRow(row.date, {
                                off: true,
                                matchedKnown: true,
                                templateId: templates.find((x) => x.kind === "off")?.id ?? "off",
                              });
                              return;
                            }
                            const currentTpl = templates.find((x) => x.id === row.templateId);
                            const workingId =
                              currentTpl && isWorkingKind(currentTpl.kind)
                                ? currentTpl.id
                                : (templates.find((x) => x.id === "custom")?.id ??
                                  templates.find((x) => isWorkingKind(x.kind))?.id ??
                                  row.templateId);
                            updateRow(row.date, {
                              off: false,
                              matchedKnown: true,
                              templateId: workingId,
                            });
                          }}
                        />
                        {!row.off ? (
                          <>
                            <View className="flex-row gap-stack">
                              <View className="flex-1">
                                <T className="mb-1 text-[13px] text-muted-foreground">{t.scanStart}</T>
                                <Input
                                  value={timeDrafts[row.date]?.start ?? "08:00"}
                                  onChangeText={(text) => updateTime(row.date, "start", text)}
                                  placeholder="08:00"
                                  keyboardType="numbers-and-punctuation"
                                  style={numeric}
                                />
                              </View>
                              <View className="flex-1">
                                <T className="mb-1 text-[13px] text-muted-foreground">{t.scanEnd}</T>
                                <Input
                                  value={timeDrafts[row.date]?.end ?? "16:00"}
                                  onChangeText={(text) => updateTime(row.date, "end", text)}
                                  placeholder="16:00"
                                  keyboardType="numbers-and-punctuation"
                                  style={numeric}
                                />
                              </View>
                            </View>
                            <View className="pt-1">
                              {templates.map((option) => (
                                <Pressable
                                  key={option.id}
                                  accessibilityRole="button"
                                  onPress={() => {
                                    tick();
                                    const off = !isWorkingKind(option.kind);
                                    updateRow(row.date, {
                                      templateId: option.id,
                                      off,
                                      start: undefined,
                                      end: undefined,
                                      matchedKnown: true,
                                    });
                                    if (!off) {
                                      setTimeDrafts((prev) => ({
                                        ...prev,
                                        [row.date]: {
                                          start: formatTimeMinutes(option.start),
                                          end: formatTimeMinutes(option.end),
                                        },
                                      }));
                                    }
                                  }}
                                  className="min-h-[44px] flex-row items-center justify-between active:opacity-60"
                                >
                                  <T
                                    className="text-[15px]"
                                    style={{
                                      color: row.templateId === option.id ? c.primary : c.foreground,
                                    }}
                                  >
                                    {templateLabel(option, t.kind)}
                                  </T>
                                  {row.templateId === option.id ? (
                                    <T className="text-[15px] font-semibold text-primary">✓</T>
                                  ) : null}
                                </Pressable>
                              ))}
                            </View>
                          </>
                        ) : null}
                        <Button variant="ghost" onPress={() => removeRow(row.date)}>
                          {t.scanRemoveDay}
                        </Button>
                      </View>
                    ) : null}
                  </View>
                );
              })}
            </View>

            <View className="mt-group gap-stack">
              <GlassButton
                label={saving ? t.scanSaving : t.scanSave}
                onPress={save}
                prominent
                fullWidth
                tint={c.action}
              />
              {employees.length > 1 ? (
                <Button variant="ghost" onPress={() => setStep("select")}>
                  {t.scanPickTitle}
                </Button>
              ) : null}
            </View>
          </>
        ) : null}

        {step === "done" ? (
          <View className="items-center gap-item rounded-card bg-card p-inset">
            <SymbolView {...symbolProps("checkmark.circle.fill")} size={48} tintColor={c.primary} />
            <T accessibilityRole="header" className="text-[22px] font-bold">
              {t.scanSavedTitle}
            </T>
            <T className="text-center text-[15px] text-muted-foreground">
              {t.scanSavedBody(savedCounts.shifts, savedCounts.offs)}
            </T>
            <View className="mt-stack w-full gap-stack">
              <GlassButton
                label={t.scanOpenPlanner}
                onPress={() => router.replace("/planner")}
                prominent
                fullWidth
                tint={c.action}
              />
              <Button variant="tinted" onPress={() => router.replace("/")}>
                {t.scanGoToday}
              </Button>
              <Button variant="ghost" onPress={resetAll}>
                {t.scanAnother}
              </Button>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
