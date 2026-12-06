"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FinderQuestion, FinderQuestionDependsOn, FinderPreviewResult } from "@/types/storefront";
import { storeApi } from "@/lib/api";
import {
  DEFAULT_FINDER_ANSWERS,
  cleanHiddenFinderBranchAnswers,
  serializeFinderAnswersToQuery,
} from "@/lib/finder-url";

interface GearFinderWizardProps {
  questions: FinderQuestion[];
}

const VALID_ANSWER_KEYS = new Set(Object.keys(DEFAULT_FINDER_ANSWERS));

const GROUP_SHORT_LABELS: Record<string, string> = {
  backpack: "Balo",
  footwear: "Giày/Sandal",
  clothing: "Quần áo",
  wearable_accessory: "Phụ kiện mặc",
  tent: "Lều",
  sleeping_bag: "Túi ngủ",
  pole: "Gậy leo núi",
  lighting: "Đèn",
  hydration: "Bình nước",
  accessory: "Phụ kiện khác",
  any: "Tất cả nhóm",
};

function GearGroupIcon({ group }: { group: string }) {
  const cls = "w-5 h-5 shrink-0";
  switch (group) {
    case "backpack":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5a3 3 0 016 0v1h2a2 2 0 012 2v11a2 2 0 01-2 2H7a2 2 0 01-2-2V8a2 2 0 012-2h2V5z" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6M9 16h6" />
        </svg>
      );
    case "footwear":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 17h16v2a1 1 0 01-1 1H5a1 1 0 01-1-1v-2zm0 0l2-8 4 2 3-4 3 4 4 2v4" />
        </svg>
      );
    case "clothing":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 4l4 3-2 4-2-1v10H9V10l-2 1-2-4 4-3a3 3 0 006 0z" />
        </svg>
      );
    case "wearable_accessory":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 14a8 8 0 0116 0v1H4v-1zm-1 1h18v2a1 1 0 01-1 1H4a1 1 0 01-1-1v-2z" />
        </svg>
      );
    case "tent":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 19l9-14 9 14H3zm9-14v14" />
        </svg>
      );
    case "sleeping_bag":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <rect x="6" y="3" width="12" height="18" rx="5" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 8h6M12 8v10" />
        </svg>
      );
    case "pole":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 3L7 21M14 5l3 1M8 17l3 1" />
        </svg>
      );
    case "lighting":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 18h6m-5 3h4M12 3a6 6 0 00-3.5 10.87c.64.48 1 1.24 1 2.04V16h5v-.09c0-.8.36-1.56 1-2.04A6 6 0 0012 3z" />
        </svg>
      );
    case "hydration":
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M10 3h4v3l2 2v11a2 2 0 01-2 2h-4a2 2 0 01-2-2V8l2-2V3z" />
        </svg>
      );
    default:
      return (
        <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10" />
        </svg>
      );
  }
}

function evaluateDependsOn(
  dependsOn: FinderQuestionDependsOn | undefined,
  answers: Record<string, string | number | boolean | string[]>
): boolean {
  if (!dependsOn) return true;
  const parentVal = answers[dependsOn.questionId];

  if (dependsOn.operator === "not_equals") {
    return parentVal !== dependsOn.value;
  }
  if (dependsOn.operator === "in" && Array.isArray(dependsOn.value)) {
    return (dependsOn.value as unknown[]).includes(parentVal);
  }
  if (dependsOn.operator === "includesAny" && Array.isArray(dependsOn.value)) {
    const allowed = dependsOn.value as string[];
    if (Array.isArray(parentVal)) {
      return parentVal.some((v) => allowed.includes(String(v)));
    }
    if (typeof parentVal === "string") {
      return allowed.includes(parentVal);
    }
    return false;
  }
  return parentVal === dependsOn.value;
}

export function GearFinderWizard({ questions }: GearFinderWizardProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [answers, setAnswers] = useState<Record<string, string | string[]>>(DEFAULT_FINDER_ANSWERS);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [preview, setPreview] = useState<FinderPreviewResult | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (searchParams.get("reset") === "1") {
        sessionStorage.removeItem("pg_finder_answers");
        setAnswers(DEFAULT_FINDER_ANSWERS);
        setCurrentIndex(0);
      } else {
        const saved = sessionStorage.getItem("pg_finder_answers");
        if (saved) {
          try {
            const parsed = JSON.parse(saved) as Record<string, unknown>;
            if (Array.isArray(parsed.gear_groups)) {
              const filtered: Record<string, unknown> = { ...DEFAULT_FINDER_ANSWERS };
              for (const [k, v] of Object.entries(parsed)) {
                if (VALID_ANSWER_KEYS.has(k)) {
                  filtered[k] = v;
                }
              }
              setAnswers(cleanHiddenFinderBranchAnswers(filtered));
            }
          } catch {
            // ignore malformed storage
          }
        }
      }
      setIsLoaded(true);
    }
  }, [searchParams]);

  useEffect(() => {
    if (isLoaded && typeof window !== "undefined") {
      sessionStorage.setItem("pg_finder_answers", JSON.stringify(answers));
    }
  }, [answers, isLoaded]);

  // Live Match Telemetry via Adapter Boundary
  useEffect(() => {
    if (!isLoaded) return;
    let active = true;
    setIsPreviewLoading(true);
    const cleaned = cleanHiddenFinderBranchAnswers(answers);
    storeApi
      .previewFinderMatch(cleaned)
      .then((res) => {
        if (active) setPreview(res);
      })
      .catch(() => {
        // keep last preview
      })
      .finally(() => {
        if (active) setIsPreviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, [answers, isLoaded]);

  const visibleQuestions = useMemo(() => {
    return questions.filter((q) => evaluateDependsOn(q.dependsOn, answers));
  }, [questions, answers]);

  const safeIndex = Math.min(currentIndex, Math.max(0, visibleQuestions.length - 1));
  const currentQ = visibleQuestions[safeIndex];

  const visibleSubGroups = useMemo(() => {
    if (!currentQ?.groups) return [];
    return currentQ.groups.filter((g) => evaluateDependsOn(g.dependsOn, answers));
  }, [currentQ, answers]);

  // Active chips for Live Advisor Sidebar
  const selectedChips = useMemo(() => {
    const chips: Array<{ key: string; removeValue?: string; label: string; value: string }> = [];
    const groups = Array.isArray(answers.gear_groups) ? answers.gear_groups : [];

    if (groups.includes("any")) {
      chips.push({ key: "gear_groups", removeValue: "any", label: "Nhóm", value: "Tất cả 10 nhóm" });
    } else {
      for (const g of groups) {
        chips.push({
          key: "gear_groups",
          removeValue: g,
          label: "Nhóm",
          value: GROUP_SHORT_LABELS[g] || g,
        });
      }
    }

    const addScalarChip = (qId: string, fieldKey: string, label: string, defaultVal = "any") => {
      const val = answers[fieldKey];
      if (typeof val === "string" && val !== defaultVal) {
        const q = questions.find((item) => item.id === qId);
        const opt =
          q?.options?.find((o) => o.value === val) ||
          q?.groups?.flatMap((g) => g.options).find((o) => o.value === val);
        chips.push({
          key: fieldKey,
          removeValue: defaultVal,
          label,
          value: opt?.label || val,
        });
      }
    };

    addScalarChip("activity", "activity", "Hoạt động");
    addScalarChip("weather", "weather", "Thời tiết");
    addScalarChip("water_need", "water_need", "Chống nước");
    addScalarChip("max_item_weight", "max_item_weight", "Trọng lượng");
    addScalarChip("capacity", "capacity_backpack", "Balo", "b_any");
    addScalarChip("capacity", "capacity_hydration", "Bình nước", "h_any");
    addScalarChip("tent_occupancy", "tent_occupancy", "Lều");
    addScalarChip("night_temperature", "night_temperature", "Nhiệt độ");
    addScalarChip("audience", "audience", "Đối tượng");
    addScalarChip("max_item_price", "max_item_price", "Ngân sách");

    return chips;
  }, [answers, questions]);

  if (isLoaded && questions.length === 0) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center">
        <div className="w-16 h-16 rounded-2xl bg-white border border-[#CBD5E1] flex items-center justify-center mx-auto mb-4 shadow-xs text-[#111827]">
          <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-[#111827] mb-2">Tư vấn đang được hoàn thiện</h2>
        <p className="text-xs text-[#64748B] mb-6 leading-relaxed">
          Hệ thống câu hỏi kỹ thuật cho hoạt động này đang được cập nhật. Quý khách vui lòng khám phá trực tiếp các trang bị leo núi &amp; dã ngoại trong danh mục.
        </p>
        <Link
          href="/collections/all"
          className="inline-flex items-center px-6 py-3 rounded-xl font-bold text-xs bg-[#111827] text-white hover:bg-[#F97316] transition-colors"
        >
          Khám phá danh mục sản phẩm
        </Link>
      </div>
    );
  }

  if (!isLoaded || !currentQ) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 bg-white border border-[#CBD5E1] rounded-3xl p-8 space-y-4">
          <div className="h-5 skeleton w-1/3" />
          <div className="h-8 skeleton w-2/3" />
          <div className="grid grid-cols-3 gap-3 pt-4">
            <div className="h-24 skeleton rounded-2xl" />
            <div className="h-24 skeleton rounded-2xl" />
            <div className="h-24 skeleton rounded-2xl" />
          </div>
        </div>
        <div className="lg:col-span-4 bg-white border border-[#CBD5E1] rounded-3xl p-6 space-y-4">
          <div className="h-16 skeleton rounded-2xl" />
          <div className="h-28 skeleton rounded-2xl" />
        </div>
      </div>
    );
  }

  const isFirstStep = safeIndex === 0;
  const isLastStep = safeIndex === visibleQuestions.length - 1;
  const hasChosenGroups = Array.isArray(answers.gear_groups) && answers.gear_groups.length > 0;

  const isCurrentValid = () => {
    if (!currentQ.required) return true;
    const val = answers[currentQ.id];
    if (currentQ.type === "multi_select") {
      return Array.isArray(val) && val.length > 0;
    }
    return val !== undefined && val !== null && String(val).trim() !== "";
  };

  const handleMultiSelectToggle = (questionId: string, optValue: string, exclusive?: boolean) => {
    setValidationError(null);
    setAnswers((prev) => {
      const existing: string[] = Array.isArray(prev[questionId]) ? (prev[questionId] as string[]) : [];
      let nextValues: string[];

      if (exclusive) {
        nextValues = existing.includes(optValue) ? [] : [optValue];
      } else {
        const withoutExclusive = existing.filter((v) => v !== "any");
        nextValues = withoutExclusive.includes(optValue)
          ? withoutExclusive.filter((v) => v !== optValue)
          : [...withoutExclusive, optValue];
      }

      const nextState = { ...prev, [questionId]: nextValues };
      return questionId === "gear_groups" ? cleanHiddenFinderBranchAnswers(nextState) : nextState;
    });
  };

  const handleSingleSelect = (fieldId: string, optValue: string) => {
    setValidationError(null);
    setAnswers((prev) => ({ ...prev, [fieldId]: optValue }));
  };

  const handleRemoveChip = (key: string, removeValue?: string) => {
    setAnswers((prev) => {
      if (key === "gear_groups") {
        const existing = Array.isArray(prev.gear_groups) ? prev.gear_groups : [];
        const nextGroups = existing.filter((g) => g !== removeValue);
        return cleanHiddenFinderBranchAnswers({ ...prev, gear_groups: nextGroups });
      }
      return { ...prev, [key]: removeValue || "any" };
    });
  };

  const handleApplyRelaxationPatch = (patch: Record<string, unknown>) => {
    setAnswers((prev) => cleanHiddenFinderBranchAnswers({ ...prev, ...patch }));
  };

  const handleJumpToQuestionId = (qId: string) => {
    const idx = visibleQuestions.findIndex((q) => q.id === qId);
    if (idx !== -1 && (hasChosenGroups || idx === 0)) {
      setValidationError(null);
      setCurrentIndex(idx);
    }
  };

  const handleNext = () => {
    if (!isCurrentValid()) {
      setValidationError("Vui lòng chọn ít nhất một nhóm trang bị trước khi tiếp tục.");
      return;
    }
    setValidationError(null);
    if (isLastStep) {
      handleSubmit();
    } else {
      setCurrentIndex((prev) => Math.min(visibleQuestions.length - 1, prev + 1));
      window.scrollTo({ top: 100, behavior: "smooth" });
    }
  };

  const handlePrev = () => {
    setValidationError(null);
    if (!isFirstStep) {
      setCurrentIndex((prev) => Math.max(0, prev - 1));
      window.scrollTo({ top: 100, behavior: "smooth" });
    }
  };

  const handleSkip = () => {
    setValidationError(null);
    setAnswers((prev) => {
      const next = { ...prev };
      if (currentQ.groups && currentQ.groups.length > 0) {
        for (const g of currentQ.groups) {
          next[g.id] = g.options.find((o) => o.value.endsWith("_any"))?.value || "any";
        }
      } else {
        next[currentQ.id] = "any";
      }
      return next;
    });
    if (isLastStep) {
      handleSubmit();
    } else {
      setCurrentIndex((prev) => Math.min(visibleQuestions.length - 1, prev + 1));
    }
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const cleaned = cleanHiddenFinderBranchAnswers(answers);
      const rec = await storeApi.submitFinderAnswers(cleaned);
      if (typeof window !== "undefined" && rec.id) {
        sessionStorage.setItem(`pg_finder_result_${rec.id}`, JSON.stringify(rec));
      }
      const qs = serializeFinderAnswersToQuery(cleaned);
      router.push(`/gear-finder/results/${rec.id}${qs ? `?${qs}` : ""}`);
    } catch (e) {
      console.error("Finder submit error:", e);
      setIsSubmitting(false);
      setSubmitError("Có lỗi xảy ra trong quá trình lọc trang bị. Vui lòng bấm thử lại.");
    }
  };

  const progressPercent = Math.round(((safeIndex + 1) / visibleQuestions.length) * 100);
  const regularQ01Options = currentQ.id === "gear_groups" ? (currentQ.options || []).filter((o) => !o.exclusive) : [];
  const exclusiveQ01Option = currentQ.id === "gear_groups" ? (currentQ.options || []).find((o) => o.exclusive) : undefined;

  if (isSubmitting) {
    return (
      <div className="max-w-2xl mx-auto py-16 px-4 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#111827] text-[#F97316] flex items-center justify-center mx-auto mb-6 shadow-md border border-slate-700">
          <svg className="w-8 h-8 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
        </div>
        <h2 className="text-2xl font-black text-[#111827] mb-2">
          Đang Đối Chiếu Thông Số Trang Bị...
        </h2>
        <p className="text-xs text-[#64748B] max-w-md mx-auto mb-8">
          Hệ thống đang lọc sản phẩm theo dung tích, trọng lượng, mức chống thấm và điều kiện rẽ nhánh từng nhóm.
        </p>

        <div className="space-y-3 max-w-md mx-auto">
          <div className="h-4 skeleton w-full" />
          <div className="h-4 skeleton w-4/5 mx-auto" />
          <div className="h-4 skeleton w-3/5 mx-auto" />
        </div>
      </div>
    );
  }

  const matchedCount = preview?.matchedCount ?? 0;
  const totalCatalog = preview?.totalSpecCatalogCount ?? 400;

  return (
    <div className="pb-24 lg:pb-6">
      {submitError && (
        <div role="alert" className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-[#DC2626] flex items-center justify-between gap-3">
          <span>{submitError}</span>
          <button
            type="button"
            onClick={handleSubmit}
            className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white font-bold hover:bg-red-700 transition-colors shrink-0"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Interactive Stepper & Progress Bar */}
      <div className="bg-white border border-[#CBD5E1] rounded-2xl p-4 sm:p-5 mb-6 shadow-xs">
        <div className="flex items-center justify-between text-xs font-semibold mb-3">
          <span className="text-[#111827] uppercase tracking-wider tabular-nums">
            Bước {safeIndex + 1} / {visibleQuestions.length}
          </span>
          <span className="text-[#64748B] font-mono tabular-nums">{progressPercent}% hoàn tất</span>
        </div>

        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden mb-4">
          <div
            className="h-full bg-[#F97316] rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Clickable Stepper Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {visibleQuestions.map((q, idx) => {
            const isCurrent = idx === safeIndex;
            const isPast = idx < safeIndex;
            const canJump = hasChosenGroups || idx === 0;
            const shortCode = `Bước ${idx + 1}`;

            return (
              <button
                key={q.id}
                type="button"
                disabled={!canJump}
                onClick={() => canJump && setCurrentIndex(idx)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors shrink-0 border tabular-nums ${
                  isCurrent
                    ? "bg-[#111827] text-white border-[#111827]"
                    : isPast
                    ? "bg-[#F97316]/10 text-[#F97316] border-[#F97316]/30 hover:bg-[#F97316]/20"
                    : canJump
                    ? "bg-[#F8FAFC] text-[#64748B] border-[#CBD5E1] hover:text-[#111827] hover:border-slate-400"
                    : "bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed"
                }`}
              >
                {shortCode}
              </button>
            );
          })}
        </div>
      </div>

      {/* 12-COLUMN SPLIT-SCREEN ADVISOR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN (8 cols): Interactive Question Card */}
        <div className="lg:col-span-8">
          <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 sm:p-8 lg:p-10 shadow-xs mb-6">
            <div className="mb-6">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="inline-block text-[11px] font-bold uppercase tracking-widest text-[#F97316]">
                  {currentQ.eyebrow}
                </span>
                {currentQ.type === "multi_select" && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#111827] text-[#FACC15]">
                    Chọn nhiều nhóm
                  </span>
                )}
                {currentQ.dependsOn && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-[#64748B]">
                    Câu rẽ nhánh theo nhóm
                  </span>
                )}
              </div>

              <h2 className="text-2xl lg:text-3xl font-bold text-[#111827] tracking-tight leading-snug mb-2.5">
                {currentQ.title}
              </h2>

              {currentQ.description && (
                <p className="text-xs sm:text-sm text-[#64748B] leading-relaxed">
                  {currentQ.description}
                </p>
              )}
            </div>

            {/* Dynamic Input Renderers */}
            <div className="py-1">
              {/* Q01 MULTI-SELECT: 3-column laptop grid + separated exclusive 'any' card */}
              {currentQ.id === "gear_groups" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                    {regularQ01Options.map((opt) => {
                      const currentVals: string[] = Array.isArray(answers.gear_groups) ? answers.gear_groups : [];
                      const isSelected = currentVals.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => handleMultiSelectToggle("gear_groups", opt.value, false)}
                          className={`text-left p-4 lg:p-5 rounded-2xl border-2 transition-all flex flex-col justify-between min-h-[44px] ${
                            isSelected
                              ? "border-[#F97316] bg-[#F97316]/5 ring-1 ring-[#F97316]"
                              : "border-[#CBD5E1] bg-white hover:border-[#111827] hover:bg-slate-50/50"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2.5 mb-2">
                            <div
                              className={`p-2 rounded-xl ${
                                isSelected ? "bg-[#F97316] text-white" : "bg-[#F8FAFC] text-[#111827] border border-[#CBD5E1]"
                              }`}
                            >
                              <GearGroupIcon group={opt.value} />
                            </div>
                            <div
                              className={`w-5 h-5 rounded flex items-center justify-center border shrink-0 mt-0.5 ${
                                isSelected ? "bg-[#F97316] border-[#F97316] text-white" : "border-slate-400 bg-white"
                              }`}
                            >
                              {isSelected && (
                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                </svg>
                              )}
                            </div>
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-[#111827] leading-snug mb-1">{opt.label}</h3>
                            {opt.description && (
                              <p className="text-[11px] text-[#64748B] leading-relaxed line-clamp-2">{opt.description}</p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Exclusive 'any' option separated cleanly */}
                  {exclusiveQ01Option && (
                    <div className="pt-2 border-t border-[#CBD5E1]/70">
                      {(() => {
                        const currentVals: string[] = Array.isArray(answers.gear_groups) ? answers.gear_groups : [];
                        const isAnySelected = currentVals.includes(exclusiveQ01Option.value);
                        return (
                          <button
                            type="button"
                            onClick={() => handleMultiSelectToggle("gear_groups", exclusiveQ01Option.value, true)}
                            className={`w-full text-left p-4 rounded-2xl border-2 transition-all flex items-center justify-between gap-4 min-h-[44px] ${
                              isAnySelected
                                ? "border-[#111827] bg-[#111827] text-white"
                                : "border-dashed border-[#CBD5E1] bg-[#F8FAFC] text-[#111827] hover:border-[#111827]"
                            }`}
                          >
                            <div>
                              <div className="flex items-center gap-2 mb-0.5">
                                <h3 className="text-sm font-bold">{exclusiveQ01Option.label}</h3>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                                    isAnySelected ? "bg-[#FACC15] text-[#111827]" : "bg-white border border-[#CBD5E1] text-[#64748B]"
                                  }`}
                                >
                                  Chọn độc lập
                                </span>
                              </div>
                              {exclusiveQ01Option.description && (
                                <p className={`text-xs ${isAnySelected ? "text-slate-300" : "text-[#64748B]"}`}>
                                  {exclusiveQ01Option.description}
                                </p>
                              )}
                            </div>
                            <div
                              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                                isAnySelected ? "border-[#F97316] bg-[#F97316]" : "border-slate-400 bg-white"
                              }`}
                            >
                              {isAnySelected && <span className="w-2 h-2 rounded-full bg-white" />}
                            </div>
                          </button>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}

              {/* COMPOUND GROUPS (Q06: capacity_backpack + capacity_hydration) */}
              {currentQ.groups && visibleSubGroups.length > 0 && (
                <div className="space-y-6">
                  {visibleSubGroups.map((grp) => {
                    const selectedVal = answers[grp.id];
                    return (
                      <div key={grp.id} className="p-4 sm:p-5 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1]">
                        <div className="mb-3.5">
                          <h3 className="text-sm font-bold text-[#111827]">{grp.title}</h3>
                          {grp.subtitle && <p className="text-xs text-[#64748B] mt-0.5">{grp.subtitle}</p>}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {grp.options.map((opt) => {
                            const isSelected = selectedVal === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => handleSingleSelect(grp.id, opt.value)}
                                className={`text-left p-4 lg:p-5 rounded-xl border-2 transition-all flex flex-col justify-between min-h-[44px] ${
                                  isSelected
                                    ? "border-[#F97316] bg-[#F97316]/5 ring-1 ring-[#F97316]"
                                    : "border-[#CBD5E1] bg-white hover:border-[#111827]"
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2 mb-1">
                                  <span className="text-sm font-bold text-[#111827]">{opt.label}</span>
                                  <span
                                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                                      isSelected ? "border-[#F97316] bg-[#F97316] text-white" : "border-slate-300 bg-white"
                                    }`}
                                  >
                                    {isSelected && (
                                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                      </svg>
                                    )}
                                  </span>
                                </div>
                                {opt.description && (
                                  <p className="text-xs text-[#64748B] leading-relaxed">{opt.description}</p>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* SINGLE SELECT (Q02–Q05, Q07–Q10) */}
              {currentQ.id !== "gear_groups" && !currentQ.groups && currentQ.type === "single_select" && currentQ.options && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {currentQ.options.map((opt) => {
                    const isSelected = answers[currentQ.id] === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleSingleSelect(currentQ.id, opt.value)}
                        className={`text-left p-4 lg:p-5 rounded-2xl border-2 transition-all flex flex-col justify-between min-h-[44px] ${
                          isSelected
                            ? "border-[#F97316] bg-[#F97316]/5 ring-1 ring-[#F97316]"
                            : "border-[#CBD5E1] bg-white hover:border-[#111827] hover:bg-slate-50/50"
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <h3 className="text-sm font-bold text-[#111827]">{opt.label}</h3>
                            <span
                              className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                                isSelected ? "border-[#F97316] bg-[#F97316] text-white" : "border-slate-300 bg-white"
                              }`}
                            >
                              {isSelected && (
                                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                </svg>
                              )}
                            </span>
                          </div>
                          {opt.description && (
                            <p className="text-xs text-[#64748B] leading-relaxed">{opt.description}</p>
                          )}
                        </div>
                        <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                          <span className={isSelected ? "font-bold text-[#F97316]" : "text-slate-400"}>
                            {isSelected ? "Đang chọn" : "Nhấn để chọn"}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Micro-guidance / Technical Note */}
            {currentQ.technicalNote && (
              <div className="mt-6 p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] text-xs text-[#64748B] leading-relaxed flex items-start gap-2.5">
                <svg className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div>
                  <strong className="text-[#111827] font-semibold">Lưu ý thông số:</strong> {currentQ.technicalNote}
                </div>
              </div>
            )}

            {validationError && (
              <div role="alert" className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-[#DC2626]">
                {validationError}
              </div>
            )}
          </div>

          {/* Wizard Navigation Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              {!isFirstStep && (
                <button
                  type="button"
                  onClick={handlePrev}
                  className="min-h-[48px] px-6 py-3 rounded-xl text-sm font-semibold text-[#111827] bg-white border border-[#CBD5E1] hover:bg-slate-50 transition-colors"
                >
                  ← Quay lại
                </button>
              )}
            </div>

            <div className="flex items-center gap-3">
              {!currentQ.required && (
                <button
                  type="button"
                  onClick={handleSkip}
                  className="min-h-[48px] px-4 py-3 rounded-xl text-sm font-semibold text-[#64748B] hover:text-[#111827] transition-colors"
                >
                  Bỏ qua bước này
                </button>
              )}

              <button
                type="button"
                onClick={handleNext}
                disabled={!isCurrentValid()}
                className={`min-h-[48px] px-8 py-3 rounded-xl text-sm font-bold transition-all shadow-sm flex items-center gap-2 ${
                  isCurrentValid()
                    ? "bg-[#F97316] text-white hover:bg-[#ea580c] active:bg-[#c2410c] shadow-orange-500/20"
                    : "bg-slate-200 text-slate-400 cursor-not-allowed border border-slate-300"
                }`}
              >
                {isLastStep ? "XEM KẾT QUẢ PHÙ HỢP" : "Tiếp tục lọc sâu hơn"}
                <svg className="w-4 h-4 ml-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (4 cols): Sticky Live Advisor Sidebar */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
          <div className="bg-white border border-[#CBD5E1] rounded-3xl p-6 shadow-xs space-y-6">
            {/* Live Match Counter */}
            <div className="p-4 rounded-2xl bg-[#111827] text-white">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                  Trạng thái lọc trực tiếp
                </span>
                {isPreviewLoading && (
                  <span className="text-[10px] text-slate-300">Đang cập nhật...</span>
                )}
              </div>
              <div className="text-2xl font-black tabular-nums tracking-tight">
                Đang khớp {matchedCount} sản phẩm
              </div>
              <p className="text-[11px] text-slate-300 mt-1 tabular-nums">
                Từ {totalCatalog} sản phẩm chuẩn hóa thông số
              </p>

              {/* CRO Fast-Track CTA */}
              {hasChosenGroups && !isLastStep && matchedCount > 0 && (
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="mt-4 w-full min-h-[44px] py-2.5 px-4 rounded-xl text-xs font-bold bg-[#F97316] text-white hover:bg-[#ea580c] transition-colors flex items-center justify-center gap-2 tabular-nums"
                >
                  <span>Xem ngay {matchedCount} sản phẩm</span>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </button>
              )}
            </div>

            {/* Zero-Match Live Warning + Quick Relaxation */}
            {preview && matchedCount === 0 && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-xs space-y-3">
                <div className="font-bold text-[#111827]">
                  Tổ hợp hiện tại cho ra 0 sản phẩm
                </div>
                {preview.narrowingCondition && (
                  <p className="text-[#64748B] leading-relaxed">
                    Điều kiện <strong className="text-[#111827]">{preview.narrowingCondition.label}</strong> đang thu hẹp danh sách về 0 mã.
                  </p>
                )}
                {preview.relaxationSuggestions.slice(0, 2).map((sug) => (
                  <button
                    key={sug.id}
                    type="button"
                    onClick={() => handleApplyRelaxationPatch(sug.patch)}
                    className="w-full text-left p-2.5 rounded-xl bg-white border border-amber-300 hover:border-[#F97316] transition-colors flex items-center justify-between gap-2"
                  >
                    <span className="font-semibold text-[#111827]">{sug.label}</span>
                    <span className="text-[11px] font-bold text-[#16A34A] tabular-nums shrink-0">
                      {sug.estimatedCount} sản phẩm
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Dynamic Branching Map */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#111827] mb-2.5">
                Tùy chọn chi tiết theo nhóm đã chọn
              </h3>
              <div className="space-y-2 text-xs">
                {[
                  {
                    qId: "capacity",
                    label: "Dung tích (Balo / Bình)",
                    open: Boolean(preview?.activeBranches.capacity_backpack || preview?.activeBranches.capacity_hydration),
                  },
                  {
                    qId: "tent_occupancy",
                    label: "Sức chứa lều",
                    open: Boolean(preview?.activeBranches.tent_occupancy),
                  },
                  {
                    qId: "night_temperature",
                    label: "Nhiệt độ túi ngủ",
                    open: Boolean(preview?.activeBranches.night_temperature),
                  },
                  {
                    qId: "audience",
                    label: "Đối tượng sử dụng",
                    open: Boolean(preview?.activeBranches.audience),
                  },
                ].map((branch) => (
                  <button
                    key={branch.qId}
                    type="button"
                    disabled={!branch.open || !hasChosenGroups}
                    onClick={() => handleJumpToQuestionId(branch.qId)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-left transition-colors ${
                      branch.open
                        ? "bg-[#F8FAFC] border-[#CBD5E1] text-[#111827] hover:border-[#F97316]"
                        : "bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed"
                    }`}
                  >
                    <span className="font-medium truncate pr-2">{branch.label}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                        branch.open ? "bg-[#16A34A]/10 text-[#16A34A]" : "bg-slate-200/70 text-slate-500"
                      }`}
                    >
                      {branch.open ? "Đang mở" : "Ẩn"}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Selected Chips Summary */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#111827]">
                  Tiêu chí đã chọn
                </h3>
                {selectedChips.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setAnswers(DEFAULT_FINDER_ANSWERS);
                      setCurrentIndex(0);
                    }}
                    className="text-[11px] font-semibold text-[#DC2626] hover:underline"
                  >
                    Xóa tất cả
                  </button>
                )}
              </div>

              {selectedChips.length === 0 ? (
                <p className="text-xs text-[#64748B] italic">
                  Chưa chọn tiêu chí nào. Hãy chọn nhóm trang bị ở bước đầu tiên để bắt đầu.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {selectedChips.map((chip, i) => (
                    <button
                      key={`${chip.key}-${chip.removeValue}-${i}`}
                      type="button"
                      onClick={() => handleRemoveChip(chip.key, chip.removeValue)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-[11px] text-[#111827] hover:border-[#DC2626] transition-colors"
                      title="Bấm để bỏ tiêu chí này"
                    >
                      <span className="text-[#64748B]">{chip.label}:</span>
                      <strong className="font-semibold">{chip.value}</strong>
                      <span className="text-[#64748B] font-bold ml-0.5">×</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Bottom Sticky Summary Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#CBD5E1] px-4 py-3 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[10px] font-bold uppercase text-[#64748B]">Khớp trực tiếp</div>
            <div className="text-sm font-black text-[#111827] tabular-nums">
              {matchedCount} sản phẩm phù hợp
            </div>
          </div>
          {hasChosenGroups && matchedCount > 0 ? (
            <button
              type="button"
              onClick={handleSubmit}
              className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold bg-[#F97316] text-white tabular-nums"
            >
              Xem ngay ({matchedCount})
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNext}
              disabled={!isCurrentValid()}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold ${
                isCurrentValid() ? "bg-[#111827] text-white" : "bg-slate-200 text-slate-400"
              }`}
            >
              {isLastStep ? "Xem kết quả" : "Tiếp tục"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
