import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'react-hot-toast';

import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute, { PublicOnlyRoute } from './components/common/ProtectedRoute';
import AppShell from './components/layout/AppShell';
import FullPageLoader from './components/ui/FullPageLoader';
import { Announcement, ChildProgress, Conversation, Messages, ParentPrivacy } from './routes/parentPages';

import Login from './pages/auth/Login';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import { NotFound, Unauthorized } from './pages/StatusPage';

// Signed-in pages load on demand, so each role only downloads its own screens.
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Profile = lazy(() => import('./pages/Profile'));

const Schools = lazy(() => import('./pages/super-admin/Schools'));
const SchoolDetail = lazy(() => import('./pages/super-admin/SchoolDetail'));
const Curricula = lazy(() => import('./pages/super-admin/Curricula'));
const Users = lazy(() => import('./pages/super-admin/Users'));
const Literacy = lazy(() => import('./pages/super-admin/literacy/Literacy'));
const LiteracyForm = lazy(() => import('./pages/super-admin/literacy/FormDetail'));

const SchoolClasses = lazy(() => import('./pages/school-admin/Classes'));
const Teachers = lazy(() => import('./pages/school-admin/Teachers'));
const Learners = lazy(() => import('./pages/school-admin/Learners'));
const LearnerDetail = lazy(() => import('./pages/school-admin/LearnerDetail'));
const SchoolClassDetail = lazy(() => import('./pages/school-admin/ClassDetail'));
const Reports = lazy(() => import('./pages/school-admin/Reports'));
const YearEnd = lazy(() => import('./pages/school-admin/YearEnd'));

const TeacherClasses = lazy(() => import('./pages/teacher/Classes'));
const TeacherClassDetail = lazy(() => import('./pages/teacher/ClassDetail'));
const LearnerProfile = lazy(() => import('./pages/teacher/LearnerProfile'));
const Assessments = lazy(() => import('./pages/teacher/Assessments'));
const AssessmentDetail = lazy(() => import('./pages/teacher/AssessmentDetail'));
const Worksheets = lazy(() => import('./pages/teacher/Worksheets'));
const WorksheetCreate = lazy(() => import('./pages/teacher/WorksheetCreate'));
const WorksheetSetCreate = lazy(() => import('./pages/teacher/WorksheetSetCreate'));
const WorksheetSetDetail = lazy(() => import('./pages/teacher/WorksheetSetDetail'));
const WorksheetDetail = lazy(() => import('./pages/teacher/WorksheetDetail'));
const WorksheetPlay = lazy(() => import('./pages/teacher/WorksheetPlay'));
const AssessReading = lazy(() => import('./pages/teacher/literacy/Assess'));
const ReadingResult = lazy(() => import('./pages/teacher/literacy/Result'));
const LearnerSheet = lazy(() => import('./pages/teacher/literacy/LearnerSheet'));
const ReadingActivities = lazy(() => import('./pages/teacher/activities/Activities'));
const ReadingActivity = lazy(() => import('./pages/teacher/activities/ActivityDetail'));

const PhonicsGames = lazy(() => import('./pages/phonics/Games'));
const PhonicsPlay = lazy(() => import('./pages/phonics/Play'));
const ParentGames = () => <PhonicsGames role="parent" />;
const ParentPlay = () => <PhonicsPlay role="parent" />;
const TeacherGames = () => <PhonicsGames role="teacher" />;
const TeacherPlay = () => <PhonicsPlay role="teacher" />;

const PrivacyNotice = lazy(() => import('./pages/PrivacyNotice'));
const SchoolPrivacy = lazy(() => import('./pages/school-admin/Privacy'));

const page = (Component) => (
  <Suspense fallback={<FullPageLoader label="Loading page…" />}>
    <Component />
  </Suspense>
);

// Messages live under each role's own section (/parent/messages, /teacher/messages…).
const messageRoutes = [
  <Route key="messages" path="messages" element={page(Messages)} />,
  <Route key="conversation" path="messages/:conversationId" element={page(Conversation)} />,
  <Route key="announcement" path="announcements/:announcementId" element={page(Announcement)} />,
];

/** The route table; exported so tests can mount it inside a MemoryRouter. */
export const AppRoutes = () => (
  <Routes>
    <Route element={<PublicOnlyRoute />}>
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
    </Route>
    {/* Reachable signed in or out: the link arrives by email. */}
    <Route path="/reset-password" element={<ResetPassword />} />
    <Route path="/privacy" element={page(PrivacyNotice)} />

    <Route element={<ProtectedRoute />}>
      {/* Games are played full screen, without the app's menus. */}
      <Route element={<ProtectedRoute allowedRoles={['parent']} />}>
        <Route path="parent/children/:learnerId/games/:game" element={page(ParentPlay)} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={['teacher']} />}>
        <Route path="teacher/learners/:learnerId/games/:game" element={page(TeacherPlay)} />
      </Route>

      <Route element={<AppShell />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={page(Dashboard)} />
        <Route path="profile" element={page(Profile)} />
        <Route path="unauthorized" element={<Unauthorized />} />

        <Route path="super-admin" element={<ProtectedRoute allowedRoles={['super_admin']} />}>
          <Route path="schools" element={page(Schools)} />
          <Route path="schools/:schoolId" element={page(SchoolDetail)} />
          <Route path="curricula" element={page(Curricula)} />
          <Route path="users" element={page(Users)} />
          <Route path="literacy" element={page(Literacy)} />
          <Route path="literacy/forms/:formId" element={page(LiteracyForm)} />
        </Route>

        <Route path="school-admin" element={<ProtectedRoute allowedRoles={['school_admin']} />}>
          <Route path="classes" element={page(SchoolClasses)} />
          <Route path="classes/:classId" element={page(SchoolClassDetail)} />
          <Route path="teachers" element={page(Teachers)} />
          <Route path="learners" element={page(Learners)} />
          <Route path="learners/:learnerId" element={page(LearnerDetail)} />
          <Route path="reports" element={page(Reports)} />
          <Route path="year-end" element={page(YearEnd)} />
          <Route path="privacy" element={page(SchoolPrivacy)} />
          <Route path="literacy/results/:literacyAssessmentId" element={page(ReadingResult)} />
          {messageRoutes}
        </Route>

        <Route path="parent" element={<ProtectedRoute allowedRoles={['parent']} />}>
          <Route path="children/:learnerId" element={page(ChildProgress)} />
          <Route path="children/:learnerId/games" element={page(ParentGames)} />
          <Route path="privacy" element={page(ParentPrivacy)} />
          {messageRoutes}
        </Route>

        <Route path="teacher" element={<ProtectedRoute allowedRoles={['teacher']} />}>
          <Route path="classes" element={page(TeacherClasses)} />
          <Route path="classes/:classId" element={page(TeacherClassDetail)} />
          <Route path="learners/:learnerId" element={page(LearnerProfile)} />
          <Route path="learners/:learnerId/games" element={page(TeacherGames)} />
          <Route path="assessments" element={page(Assessments)} />
          <Route path="assessments/:assessmentId" element={page(AssessmentDetail)} />
          {/* Old bookmark: grading is now the "To mark" filter. */}
          <Route path="grading" element={<Navigate to="/teacher/assessments?status=to_mark" replace />} />
          <Route path="worksheets" element={page(Worksheets)} />
          <Route path="worksheets/new" element={page(WorksheetCreate)} />
          <Route path="worksheets/sets/new" element={page(WorksheetSetCreate)} />
          <Route path="worksheets/sets/:setId" element={page(WorksheetSetDetail)} />
          <Route path="worksheets/:worksheetId/do" element={page(WorksheetPlay)} />
          <Route path="worksheets/:worksheetId" element={page(WorksheetDetail)} />
          <Route path="literacy/assess/:learnerId" element={page(AssessReading)} />
          <Route path="literacy/results/:literacyAssessmentId" element={page(ReadingResult)} />
          <Route path="literacy/forms/:formId/sheet" element={page(LearnerSheet)} />
          <Route path="activities" element={page(ReadingActivities)} />
          <Route path="activities/:activityId" element={page(ReadingActivity)} />
          {messageRoutes}
        </Route>
      </Route>
    </Route>

    <Route path="*" element={<NotFound />} />
  </Routes>
);

function App() {
  return (
    <BrowserRouter>
      {/* Respect the OS "reduce motion" setting for every framer-motion animation. */}
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              className: 'el-toast',
              success: { iconTheme: { primary: '#15803d', secondary: '#fff' } },
              error: { iconTheme: { primary: '#dc2626', secondary: '#fff' } },
            }}
          />

          <AppRoutes />
        </AuthProvider>
      </MotionConfig>
    </BrowserRouter>
  );
}

export default App;
