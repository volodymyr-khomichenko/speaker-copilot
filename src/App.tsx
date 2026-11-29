import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { Presentation, RunRecord, RunReport } from "./lib/types";
import { uid } from "./lib/types";
import {
  deletePresentation,
  importPresentations,
  loadPresentationsWithSeed,
  newPresentation,
  talksBackup,
  upsertPresentation,
  getSaveError
} from "./lib/storage";
import { clearSession, loadSession } from "./lib/session";
import { applyAppUpdate, listenForAppUpdate } from "./pwa";
import { useCloud } from "./hooks/useCloud";
import { AccountBar } from "./components/AccountBar";
import { PresentationList } from "./screens/PresentationList";
import { Settings } from "./screens/Settings";
import { PresentationEditor } from "./screens/PresentationEditor";
import { PresentationMode } from "./screens/PresentationMode";
import { RateRun } from "./screens/RateRun";

type Route =
  | { screen: "list" }
  | { screen: "settings" }
  | { screen: "edit"; presentation: Presentation; creating?: boolean }
  | { screen: "present"; presentation: Presentation }
  | {
      screen: "rate";
      presentation: Presentation;
      mode: "test" | "live";
      report: RunReport;
    };

export default function App() {
  const [presentations, setPresentations] = useState<Presentation[]>(
    loadPresentationsWithSeed
  );
  const [route, setRoute] = useState<Route>(() => {
    const session = loadSession();
    if (!session) return { screen: "list" };
    const talk = loadPresentationsWithSeed().find((p) => p.id === session.presentationId);
    if (!talk) {
      clearSession();
      return { screen: "list" };
    }
    return { screen: "present", presentation: talk };
  });
  const [soundOn, setSoundOn] = useState(() => {
    try {
      return localStorage.getItem("scl:sound") !== "0";
    } catch {
      return true;
    }
  });
  const [saveError, setSaveError] = useState<string | null>(getSaveError);
  const [updateReady, setUpdateReady] = useState(false);
  const onCloudList = useCallback((list: Presentation[]) => {
    setPresentations(list);
  }, []);
  const cloud = useCloud(onCloudList);

  useEffect(() => {
    const onSave = () => setSaveError(getSaveError());
    window.addEventListener("scl:save-error", onSave);
    return () => window.removeEventListener("scl:save-error", onSave);
  }, []);

  useEffect(() => listenForAppUpdate(() => setUpdateReady(true)), []);

  useEffect(() => {
    if (!updateReady) return;
    // Don't reload over a talk that is on stage. The button stays available.
    if (route.screen === "present" || route.screen === "rate") return;
    if (loadSession()) return;
    const timer = window.setTimeout(() => applyAppUpdate(), 1500);
    return () => window.clearTimeout(timer);
  }, [updateReady, route.screen]);

  const toggleSound = () =>
    setSoundOn((v) => {
      const next = !v;
      try {
        localStorage.setItem("scl:sound", next ? "1" : "0");
      } catch {
        /* the choice still applies for this visit */
      }
      return next;
    });

  useEffect(() => {
    if (cloud.accountChoice && route.screen === "list") setRoute({ screen: "settings" });
  }, [cloud.accountChoice, route.screen]);

  let account: ReactNode = null;
  if (cloud.enabled && route.screen === "settings") {
    account = (
      <AccountBar
        email={cloud.email}
        status={cloud.status}
        notice={cloud.notice}
        onSignIn={cloud.signIn}
        onSignOut={cloud.signOut}
        onDeleteCloud={cloud.deleteCloud}
        onRetry={cloud.retry}
        accountChoice={cloud.accountChoice}
        onKeepSeparate={cloud.keepSeparate}
        onMergeAccounts={cloud.mergeAccounts}
        onDismissAccountChoice={cloud.dismissAccountChoice}
      />
    );
  }


  const byId = (id: string) => presentations.find((p) => p.id === id);

  let screen: ReactNode;
  switch (route.screen) {
    case "edit":
      screen = (
        <PresentationEditor
          key={route.presentation.id}
          initial={route.presentation}
          creating={route.creating}
          onSave={(p) => {
            setPresentations(upsertPresentation(p));
            setRoute({ screen: "list" });
          }}
          onCancel={() => setRoute({ screen: "list" })}
        />
      );
      break;

    case "present":
      screen = (
        <PresentationMode
          presentation={route.presentation}
          soundOn={soundOn}
          onToggleSound={toggleSound}
          onExit={() => setRoute({ screen: "list" })}
          onEditTalk={() =>
            setRoute({ screen: "edit", presentation: route.presentation })
          }
          onUpdate={(p) => {
            setPresentations(upsertPresentation(p));
            setRoute({ screen: "present", presentation: p });
          }}
          onEnd={(report, mode) =>
            setRoute({
              screen: "rate",
              presentation: route.presentation,
              mode,
              report
            })
          }
        />
      );
      break;

    case "rate": {
      const saveRun = (ratings: Record<string, number>, comment: string) => {
        const record: RunRecord = {
          id: uid(),
          mode: route.mode,
          endedAt: route.report.endedAt,
          plannedTotal: route.report.plannedTotal,
          actualTotal: route.report.actualTotal,
          sections: route.report.sections,
          ratings,
          comment
        };
        const updated: Presentation = {
          ...route.presentation,
          runs: [record, ...(route.presentation.runs ?? [])],
          testRunsDone:
            route.mode === "test"
              ? (route.presentation.testRunsDone ?? 0) + 1
              : (route.presentation.testRunsDone ?? 0),
          updatedAt: Date.now()
        };
        setPresentations(upsertPresentation(updated));
        // Back to this talk's card (standby), not to the whole list.
        setRoute({ screen: "present", presentation: updated });
      };
      screen = (
        <RateRun
          report={route.report}
          mode={route.mode}
          onSave={saveRun}
          onSkip={() => saveRun({}, "")}
        />
      );
      break;
    }

    case "settings":
      screen = (
        <Settings
          account={account}
          soundOn={soundOn}
          onToggleSound={toggleSound}
          onBack={() => setRoute({ screen: "list" })}
          canExport={presentations.length > 0}
          onExport={() => {
            const blob = new Blob([JSON.stringify(talksBackup(presentations), null, 2)], {
              type: "application/json"
            });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            const day = new Date().toISOString().slice(0, 10);
            a.href = url;
            a.download = `speaker-copilot-${day}.json`;
            a.click();
            URL.revokeObjectURL(url);
          }}
          onImport={(talks) => setPresentations(importPresentations(talks))}
        />
      );
      break;

    default:
      screen = (
        <PresentationList
          presentations={presentations}
          onCreate={() =>
            setRoute({ screen: "edit", presentation: newPresentation(), creating: true })
          }
          onEdit={(id) => {
            const p = byId(id);
            if (p) setRoute({ screen: "edit", presentation: p });
          }}
          onOpen={(id) => {
            const p = byId(id);
            if (p) setRoute({ screen: "present", presentation: p });
          }}
          onDelete={(id) => setPresentations(deletePresentation(id))}
          onSettings={() => setRoute({ screen: "settings" })}
        />
      );
  }

  return (
    <>
      {saveError ? (
        <div
          role="alert"
          className="fixed inset-x-0 top-0 z-[70] bg-ink px-4 py-2 text-center text-sm text-stage"
        >
          {saveError}
        </div>
      ) : null}
      {screen}
      {updateReady ? (
        <div className="fixed inset-x-0 bottom-0 z-[70] px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-line bg-panel px-4 py-3 shadow-lg">
            <p className="text-sm font-semibold">Update available</p>
            <button
              type="button"
              onClick={() => applyAppUpdate()}
              className="display rounded-xl bg-onair px-4 py-2 text-sm font-bold text-stage"
            >
              Refresh
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
