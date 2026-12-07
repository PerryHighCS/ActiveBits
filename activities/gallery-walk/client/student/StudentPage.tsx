import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { generateShortId } from '../../shared/id.js';
import { DEFAULT_NOTE_STYLE_ID, isNoteStyleId } from '../../shared/noteStyles.js';
import FeedbackView from '../components/FeedbackView.js';
import GalleryWalkSoloViewer from '../components/GalleryWalkSoloViewer.js';
import LocalReviewerForm from '../components/LocalReviewerForm.js';
import ProjectStationCard from '../components/ProjectStationCard.js';
import RegistrationForm from '../components/RegistrationForm.js';
import ReviewerPanel from '../components/ReviewerPanel.js';
import ReviewerScanner from '../components/ReviewerScanner.js';
import useGalleryWalkSession, {
    type GalleryWalkFeedbackEntry,
    type GalleryWalkRevieweeRecord,
    getMessageFeedbackEntry,
    getMessageReviewees,
    mergeFeedbackEntries,
} from '../hooks/useGalleryWalkSession.js';
import { resolveStoredRevieweeDecision } from './kioskRegistration.js';

const REVIEWEE_ID_PATTERN = /^[A-Z0-9]{6}$/;
const REVIEWER_ID_PATTERN = /^[A-Z0-9]{6,12}$/;
const REVIEWER_NAME_MAX_LENGTH = 200;

interface SessionPayload {
  stage?: string;
  feedback?: GalleryWalkFeedbackEntry[];
  reviewees?: Record<string, GalleryWalkRevieweeRecord>;
  sessionId?: string;
}

interface SessionDataProp {
  sessionId?: string | null;
  data?: SessionPayload;
}

interface StudentPageProps {
  sessionData?: SessionDataProp;
}

interface ReviewerSaveResponse {
  error?: string;
}

interface RevieweeFeedbackResponse {
  feedback?: GalleryWalkFeedbackEntry[];
  revision?: unknown;
  reviewee?: GalleryWalkRevieweeRecord;
  config?: { title?: string };
}

interface ScannerSuccessData {
  pathname: string;
  reviewee: string;
  hash: string;
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

function GalleryWalkLiveStudentPage({ sessionData }: StudentPageProps) {
  const sessionId = sessionData?.sessionId || null;
  const location = useLocation();
  const navigate = useNavigate();

  const query = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const requestedReviewee = query.get('reviewee');
  const isReviewerMode = Boolean(requestedReviewee);

  const kioskStoragePrefix = sessionId ? `gallery-walk:${sessionId}` : null;
  const reviewerStoragePrefix = sessionId ? `gallery-walk:${sessionId}:reviewer` : null;

  const [sessionClosed, setSessionClosed] = useState(false);

  const [revieweeId, setRevieweeId] = useState<string | null>(null);
  const [revieweeRecord, setRevieweeRecord] = useState<GalleryWalkRevieweeRecord | null>(null);
  const [registrationName, setRegistrationName] = useState('');
  const [registrationProject, setRegistrationProject] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [registrationError, setRegistrationError] = useState<string | null>(null);

  const [localReviewerName, setLocalReviewerName] = useState('');
  const [localMessage, setLocalMessage] = useState('');
  const [isSubmittingLocal, setIsSubmittingLocal] = useState(false);
  const [localFormNotice, setLocalFormNotice] = useState<string | null>(null);
  const [stageChangePending, setStageChangePending] = useState(false);
  const [showFeedbackView, setShowFeedbackView] = useState(() => (sessionData?.data?.stage || 'gallery') === 'review');
  // This station's notes, keyed by the station they belong to so a response for a
  // station no longer shown cannot leak in. Merged by id (feedback is add-only), so an
  // older response arriving after a newer one cannot remove a note.
  const [stationFeedback, setStationFeedback] = useState<{
    revieweeId: string | null;
    entries: GalleryWalkFeedbackEntry[];
  }>({ revieweeId: null, entries: [] });
  const [isLoadingFeedback, setIsLoadingFeedback] = useState(false);
  const pendingFeedbackRequestsRef = useRef(0);
  const [localStyleId, setLocalStyleId] = useState(DEFAULT_NOTE_STYLE_ID);

  const {
    stage,
    reviewees,
    addReviewees,
    sessionTitle,
    applyServerTitle,
    lastMessage,
    reconnectResyncCount,
  } = useGalleryWalkSession(sessionId, { initialData: sessionData?.data });
  const registrationInFlightRef = useRef(false);

  // The cached reviewee list can lag behind this kiosk's own registration, so a
  // missing entry here is never a reason to forget the station (see
  // resolveStoredRevieweeDecision); it only fills in the record once it arrives.
  useEffect(() => {
    if (revieweeId == null) return;
    const record = reviewees[revieweeId];
    if (record) setRevieweeRecord(record);
  }, [revieweeId, reviewees]);

  const revieweeFeedback = useMemo(
    () => (stationFeedback.revieweeId === revieweeId ? stationFeedback.entries : []),
    [stationFeedback, revieweeId],
  );

  const studentReviewees = useMemo<Record<string, GalleryWalkRevieweeRecord>>(() => {
    if (revieweeId == null) return {};
    return { [revieweeId]: revieweeRecord || {} };
  }, [revieweeId, revieweeRecord]);

  const studentFeedbackByReviewee = useMemo<Record<string, GalleryWalkFeedbackEntry[]>>(() => {
    if (revieweeId == null) return {};
    return { [revieweeId]: revieweeFeedback };
  }, [revieweeId, revieweeFeedback]);

  const [reviewerId, setReviewerId] = useState<string | null>(null);
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerNameInput, setReviewerNameInput] = useState('');
  const [reviewerNameError, setReviewerNameError] = useState<string | null>(null);
  const [isSavingReviewerName, setIsSavingReviewerName] = useState(false);
  const [reviewerMessage, setReviewerMessage] = useState('');
  const [reviewerNotice, setReviewerNotice] = useState<string | null>(null);
  const [isSubmittingReviewerFeedback, setIsSubmittingReviewerFeedback] = useState(false);
  const [canScanNext, setCanScanNext] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [reviewerStyleId, setReviewerStyleId] = useState(DEFAULT_NOTE_STYLE_ID);

  const handleLocalFeedbackCancel = () => {
    setLocalReviewerName('');
    setLocalMessage('');
    setLocalFormNotice(null);
    setLocalStyleId(DEFAULT_NOTE_STYLE_ID);
  };

  const handleReviewerMessageChange = useCallback((value: string) => {
    if (canScanNext) setCanScanNext(false);
    setReviewerMessage(value);
  }, [canScanNext]);

  const handleReviewerStyleChange = useCallback((value: string) => {
    if (!isNoteStyleId(value)) return;
    setReviewerStyleId(value);
    if (reviewerStoragePrefix) {
      localStorage.setItem(`${reviewerStoragePrefix}:styleId`, value);
    }
  }, [reviewerStoragePrefix]);

  const handleStudentDownload = useCallback(() => {
    if (sessionId == null || revieweeId == null) return;
    const payload = {
      version: 1,
      exportedAt: Date.now(),
      sessionId,
      revieweeId,
      reviewee: revieweeRecord || null,
      config: { title: sessionTitle || undefined },
      feedback: revieweeFeedback,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const slugSource = revieweeRecord?.name || revieweeRecord?.projectTitle || revieweeId || 'participant';
    const slug = slugSource.toString().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'participant';
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `gallery-walk-${sessionId}-${slug}-${timestamp}.gw`;
    anchor.click();
    URL.revokeObjectURL(url);
  }, [revieweeFeedback, revieweeRecord, revieweeId, sessionId, sessionTitle]);

  const kioskJoinUrl = useMemo(() => {
    if (sessionId == null || revieweeId == null || typeof window === 'undefined') return '';
    return `${window.location.origin}/${sessionId}?reviewee=${encodeURIComponent(revieweeId)}`;
  }, [sessionId, revieweeId]);

  useEffect(() => {
    if (kioskStoragePrefix == null || sessionId == null) return undefined;
    const storageKey = `${kioskStoragePrefix}:revieweeId`;
    const storedId = localStorage.getItem(storageKey);
    if (!storedId) return undefined;
    const safeId = storedId.trim();
    if (!REVIEWEE_ID_PATTERN.test(safeId)) {
      localStorage.removeItem(storageKey);
      return undefined;
    }
    setRevieweeId(safeId);

    // Ask the server whether the saved station still exists; only an authoritative
    // "session exists, station does not" answer sends the kiosk back to registration.
    let cancelled = false;
    const verify = async () => {
      let status: number | null = null;
      let body: unknown;
      try {
        const res = await fetch(`/api/gallery-walk/${sessionId}/feedback/${encodeURIComponent(safeId)}`);
        status = res.status;
        body = await res.json().catch(() => undefined);
      } catch (err) {
        console.warn('Unable to verify saved gallery walk station; keeping it', err);
      }
      if (cancelled) return;
      if (resolveStoredRevieweeDecision({ status, body }) === 'clear') {
        localStorage.removeItem(storageKey);
        setRevieweeId((current) => (current === safeId ? null : current));
        setRevieweeRecord(null);
      }
    };
    void verify();
    return () => {
      cancelled = true;
    };
  }, [kioskStoragePrefix, sessionId]);

  useEffect(() => {
    if (isReviewerMode !== true || reviewerStoragePrefix == null) return;
    const cachedId = localStorage.getItem(`${reviewerStoragePrefix}:reviewerId`);
    const cachedName = localStorage.getItem(`${reviewerStoragePrefix}:reviewerName`);
    const cachedStyle = localStorage.getItem(`${reviewerStoragePrefix}:styleId`);
    if (cachedId && REVIEWER_ID_PATTERN.test(cachedId.trim())) {
      setReviewerId(cachedId.trim());
    } else if (cachedId) {
      localStorage.removeItem(`${reviewerStoragePrefix}:reviewerId`);
    }
    if (cachedName) {
      const safeName = cachedName.trim();
      if (safeName && safeName.length <= REVIEWER_NAME_MAX_LENGTH) {
        setReviewerName(safeName);
        setReviewerNameInput(safeName);
      } else {
        localStorage.removeItem(`${reviewerStoragePrefix}:reviewerName`);
      }
    }
    if (cachedStyle && isNoteStyleId(cachedStyle)) {
      setReviewerStyleId(cachedStyle);
    }
  }, [isReviewerMode, reviewerStoragePrefix]);

  const revieweeIdRef = useRef(revieweeId);
  revieweeIdRef.current = revieweeId;

  const fetchRevieweeFeedback = useCallback(async () => {
    if (sessionId == null || revieweeId == null) return;
    const requestedId = revieweeId;
    pendingFeedbackRequestsRef.current += 1;
    setIsLoadingFeedback(true);
    try {
      const res = await fetch(`/api/gallery-walk/${sessionId}/feedback/${encodeURIComponent(requestedId)}`);
      if (res.ok !== true) throw new Error('Failed to fetch feedback');
      const data = (await res.json()) as RevieweeFeedbackResponse;
      if (revieweeIdRef.current !== requestedId) return;
      const incoming = Array.isArray(data.feedback) ? data.feedback : [];
      setStationFeedback((prev) => ({
        revieweeId: requestedId,
        entries: prev.revieweeId === requestedId ? mergeFeedbackEntries(prev.entries, incoming) : incoming,
      }));
      if (data.reviewee) setRevieweeRecord(data.reviewee);
      if (data.config?.title) applyServerTitle(data.config.title, data.revision);
    } catch (err) {
      console.error('Failed to fetch reviewee feedback', err);
    } finally {
      pendingFeedbackRequestsRef.current -= 1;
      if (pendingFeedbackRequestsRef.current === 0) setIsLoadingFeedback(false);
    }
  }, [sessionId, revieweeId, applyServerTitle]);

  useEffect(() => {
    if (showFeedbackView) {
      void fetchRevieweeFeedback();
    }
  }, [showFeedbackView, fetchRevieweeFeedback]);

  // Feedback added while the socket was down is not replayed, so after a reconnect
  // resync reload this station's notes if they are showing.
  const showFeedbackViewRef = useRef(showFeedbackView);
  showFeedbackViewRef.current = showFeedbackView;
  useEffect(() => {
    if (reconnectResyncCount > 0 && showFeedbackViewRef.current) {
      void fetchRevieweeFeedback();
    }
  }, [reconnectResyncCount, fetchRevieweeFeedback]);

  const handleRevieweeRegistration = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sessionId == null || registrationInFlightRef.current) return;
    const trimmedName = registrationName.trim();
    if (trimmedName == null || trimmedName === '') {
      setRegistrationError('Please enter your name.');
      return;
    }
    const trimmedProject = registrationProject.trim();
    const newId = revieweeId || generateShortId();
    registrationInFlightRef.current = true;
    setIsRegistering(true);
    setRegistrationError(null);
    try {
      const res = await fetch(`/api/gallery-walk/${sessionId}/reviewee`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          revieweeId: newId,
          name: trimmedName,
          projectTitle: trimmedProject || undefined,
        }),
      });
      if (res.ok !== true) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Unable to register');
      }
      const data = (await res.json()) as {
        revieweeId?: string;
        reviewees?: Record<string, GalleryWalkRevieweeRecord>;
      };
      const assignedId = data.revieweeId || newId;
      setRevieweeId(assignedId);
      if (kioskStoragePrefix) {
        localStorage.setItem(`${kioskStoragePrefix}:revieweeId`, assignedId);
      }
      const latestRecord = data.reviewees?.[assignedId] || { name: trimmedName, projectTitle: trimmedProject };
      setRevieweeRecord(latestRecord);
      // Stations are never removed, so merging keeps whichever of the reply or a
      // websocket broadcast arrived first.
      addReviewees({ ...(data.reviewees ?? {}), [assignedId]: latestRecord });
    } catch (err) {
      setRegistrationError(getErrorMessage(err, 'Unable to register'));
    } finally {
      registrationInFlightRef.current = false;
      setIsRegistering(false);
    }
  };

  const handleLocalFeedbackSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sessionId == null || revieweeId == null) return;
    const reviewerNameInputValue = localReviewerName.trim();
    const message = localMessage.trim();
    if (reviewerNameInputValue == null || reviewerNameInputValue === '' || message == null || message === '') {
      setLocalFormNotice('Please provide both a name and feedback message.');
      return;
    }
    setIsSubmittingLocal(true);
    setLocalFormNotice(null);
    const kioskReviewerId = generateShortId(8);
    try {
      await fetch(`/api/gallery-walk/${sessionId}/reviewer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewerId: kioskReviewerId, name: reviewerNameInputValue }),
      });
      const res = await fetch(`/api/gallery-walk/${sessionId}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revieweeId, reviewerId: kioskReviewerId, message, styleId: localStyleId }),
      });
      if (res.ok !== true) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Failed to submit feedback');
      }
      setLocalReviewerName('');
      setLocalMessage('');
      setLocalStyleId(DEFAULT_NOTE_STYLE_ID);
      setLocalFormNotice('Feedback submitted. Thank you!');
      if (stage === 'review' && stageChangePending) {
        setStageChangePending(false);
        setShowFeedbackView(true);
        void fetchRevieweeFeedback();
      }
    } catch (err) {
      setLocalFormNotice(getErrorMessage(err, 'Failed to submit feedback'));
    } finally {
      setIsSubmittingLocal(false);
    }
  };

  useEffect(() => {
    if (stage === 'review') {
      if (localMessage.trim().length > 0 || isSubmittingLocal) {
        setStageChangePending(true);
      } else {
        setStageChangePending(false);
        setShowFeedbackView(true);
      }
    } else {
      setStageChangePending(false);
      setShowFeedbackView(false);
    }
  }, [stage, localMessage, isSubmittingLocal]);

  useEffect(() => {
    if (stage === 'review' && stageChangePending && !localMessage.trim() && !isSubmittingLocal) {
      setStageChangePending(false);
      setShowFeedbackView(true);
    }
  }, [stage, stageChangePending, localMessage, isSubmittingLocal]);

  useEffect(() => {
    if (lastMessage == null) return;
    if (lastMessage.type === 'session-ended') {
      if (showFeedbackView || isReviewerMode) {
        setSessionClosed(true);
      } else {
        void navigate('/session-ended');
      }
      return;
    }

    if (lastMessage.type === 'reviewees-updated' && revieweeId) {
      const updated = getMessageReviewees(lastMessage)[revieweeId];
      if (updated) setRevieweeRecord(updated);
    }

    if (lastMessage.type === 'feedback-added') {
      const entry = getMessageFeedbackEntry(lastMessage);
      if (entry?.to === revieweeId && showFeedbackView) {
        void fetchRevieweeFeedback();
      }
    }
  }, [lastMessage, showFeedbackView, isReviewerMode, navigate, revieweeId, fetchRevieweeFeedback]);

  const handleReviewerIdentitySave = async () => {
    if (sessionId == null || requestedReviewee == null) return;
    const trimmed = reviewerNameInput.trim();
    if (trimmed == null || trimmed === '') {
      setReviewerNameError('Name is required.');
      return;
    }
    setReviewerNameError(null);
    setIsSavingReviewerName(true);
    const nextId = reviewerId || generateShortId(8);
    try {
      const res = await fetch(`/api/gallery-walk/${sessionId}/reviewer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewerId: nextId, name: trimmed }),
      });
      if (res.ok !== true) {
        const data = (await res.json().catch(() => ({}))) as ReviewerSaveResponse;
        throw new Error(data.error || 'Unable to save reviewer info');
      }
      setReviewerId(nextId);
      setReviewerName(trimmed);
      if (reviewerStoragePrefix) {
        localStorage.setItem(`${reviewerStoragePrefix}:reviewerId`, nextId);
        localStorage.setItem(`${reviewerStoragePrefix}:reviewerName`, trimmed);
      }
    } catch (err) {
      setReviewerNameError(getErrorMessage(err, 'Unable to save reviewer info'));
    } finally {
      setIsSavingReviewerName(false);
    }
  };

  const handleReviewerFeedbackSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sessionId == null || requestedReviewee == null) {
      setReviewerNotice('Invalid project link. Please rescan the QR code.');
      return;
    }
    if (reviewerId == null || reviewerName == null) {
      setReviewerNotice('Enter your name before leaving feedback.');
      return;
    }
    const trimmed = reviewerMessage.trim();
    if (trimmed == null || trimmed === '') {
      setReviewerNotice('Please type your feedback first.');
      return;
    }
    setIsSubmittingReviewerFeedback(true);
    setReviewerNotice(null);
    try {
      const res = await fetch(`/api/gallery-walk/${sessionId}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revieweeId: requestedReviewee, reviewerId, message: trimmed, styleId: reviewerStyleId }),
      });
      if (res.ok !== true) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Failed to submit feedback');
      }
      setReviewerMessage('');
      setReviewerNotice('Feedback submitted. Thank you!');
      setCanScanNext(true);
    } catch (err) {
      setReviewerNotice(getErrorMessage(err, 'Failed to submit feedback'));
    } finally {
      setIsSubmittingReviewerFeedback(false);
    }
  };

  const handleReviewerCancel = () => {
    if (reviewerMessage.trim()) {
      setReviewerMessage('');
      setReviewerNotice('Feedback draft cleared.');
    }
    setCanScanNext(true);
  };

  const handleScannerSuccess = useCallback(({ pathname, reviewee, hash }: ScannerSuccessData) => {
    if (reviewee == null || !REVIEWEE_ID_PATTERN.test(reviewee)) {
      setScannerError('scanner-invalid');
      return;
    }
    setCanScanNext(false);
    setReviewerMessage('');
    setReviewerNotice(null);
    void navigate(`${pathname}?reviewee=${encodeURIComponent(reviewee)}${hash}`);
  }, [navigate]);

  const handleScannerState = useCallback((code: string | null) => {
    setScannerError(code);
  }, []);

  const renderReviewerContent = () => {
    if (requestedReviewee == null) {
      return <p className="text-red-600">Missing project reference. Please scan a valid QR code.</p>;
    }
    const targetRevieweeRecord = reviewees?.[requestedReviewee] || revieweeRecord;
    return (
      <ReviewerPanel
        reviewerName={reviewerName}
        reviewerNameInput={reviewerNameInput}
        reviewerNameError={reviewerNameError}
        hasExistingName={Boolean(reviewerId)}
        isSavingReviewerName={isSavingReviewerName}
        onNameChange={setReviewerNameInput}
        onSaveIdentity={handleReviewerIdentitySave}
        projectTitle={targetRevieweeRecord?.projectTitle}
        reviewerMessage={reviewerMessage}
        onMessageChange={handleReviewerMessageChange}
        reviewerNotice={reviewerNotice}
        isSubmittingFeedback={isSubmittingReviewerFeedback}
        onSubmitFeedback={handleReviewerFeedbackSubmit}
        onCancelFeedback={handleReviewerCancel}
        onOpenScanner={() => {
          setScannerError(null);
          setIsScannerOpen(true);
        }}
        scannerError={scannerError}
        canScanNext={canScanNext}
        reviewerStyleId={reviewerStyleId}
        onStyleChange={handleReviewerStyleChange}
      />
    );
  };

  const renderModeContent = () => {
    if (sessionId == null) {
      return <p className="text-red-600">Missing session information.</p>;
    }
    if (isReviewerMode) {
      return renderReviewerContent();
    }
    if (revieweeId == null) {
      return (
        <RegistrationForm
          name={registrationName}
          projectTitle={registrationProject}
          onNameChange={setRegistrationName}
          onProjectChange={setRegistrationProject}
          onSubmit={handleRevieweeRegistration}
          error={registrationError}
          isSubmitting={isRegistering}
        />
      );
    }
    if (showFeedbackView) {
      return (
        <FeedbackView
          revieweeRecord={revieweeRecord}
          sessionTitle={sessionTitle}
          sessionClosed={sessionClosed}
          onDownload={handleStudentDownload}
          studentReviewees={studentReviewees}
          studentFeedbackByReviewee={studentFeedbackByReviewee}
          isLoadingFeedback={isLoadingFeedback}
        />
      );
    }

    const fallbackForm =
      stage !== 'review' ? (
        <div className="rounded-lg border border-gray-200 bg-white p-6 shadow">
          <h3 className="text-lg font-semibold mb-2">No phone? No problem.</h3>
          <p className="text-gray-600 mb-4">Type your name and feedback below.</p>
          <LocalReviewerForm
            reviewerName={localReviewerName}
            message={localMessage}
            onNameChange={setLocalReviewerName}
            onMessageChange={setLocalMessage}
            onSubmit={handleLocalFeedbackSubmit}
            onCancel={handleLocalFeedbackCancel}
            styleId={localStyleId}
            onStyleChange={(value) => {
              if (isNoteStyleId(value)) setLocalStyleId(value);
            }}
            disabled={stage === 'review' && showFeedbackView}
            notice={localFormNotice}
            isSubmitting={isSubmittingLocal}
          />
        </div>
      ) : null;

    return (
      <ProjectStationCard
        projectTitle={revieweeRecord?.projectTitle}
        joinUrl={kioskJoinUrl}
        fallbackForm={fallbackForm}
      />
    );
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-6 student-page">
      <header className="student-header space-y-2">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="student-title text-3xl font-bold">Gallery Walk</h1>
          </div>
          <p className="text-gray-600 student-session">
            Session ID: <span className="font-mono">{sessionId}</span>
          </p>
        </div>
      </header>
      {renderModeContent()}
      {stage === 'review' && !showFeedbackView && !isReviewerMode && (
        <p className="text-center text-sm text-gray-600">
          Review mode has started. Finish the current comment to see collected feedback.
        </p>
      )}
      {sessionClosed && isReviewerMode && (
        <p className="text-center text-sm text-gray-600">
          This session has ended. New feedback will not be saved.
        </p>
      )}
      <ReviewerScanner
        isOpen={isScannerOpen}
        sessionId={sessionId}
        onClose={() => setIsScannerOpen(false)}
        onSuccess={handleScannerSuccess}
        onError={handleScannerState}
      />
    </div>
  );
}

export default function StudentPage({ sessionData }: StudentPageProps) {
  const sessionId = sessionData?.sessionId || null;
  const isSoloMode = typeof sessionId === 'string' && sessionId.startsWith('solo-gallery-walk');
  if (isSoloMode) {
    return (
      <div className="mx-auto flex max-w-4xl flex-col gap-6 p-6 student-page">
        <header className="student-header space-y-2">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="student-title text-3xl font-bold">Review Gallery Walk Feedback</h1>
            </div>
          </div>
        </header>
        <GalleryWalkSoloViewer />
      </div>
    );
  }
  return <GalleryWalkLiveStudentPage sessionData={sessionData} />;
}
