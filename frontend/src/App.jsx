import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'react-hot-toast';

import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute, { PublicOnlyRoute } from './components/common/ProtectedRoute';
import AppShell from './components/layout/AppShell';
import FullPageLoader from './components/ui/FullPageLoader';
import {
  Announcement,
  ChildComments,
  ChildLayout,
  ChildOverview,
  ChildPhonics,
  ChildReading,
  ChildReport,
  ChildSubjects,
  Conversation,
  Messages,
  MessagesLayout,
  ParentGamesHome,
  ParentPrivacy,
} from './routes/parentPages';

import Login from './pages/auth/Login';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import { NotFound, Unauthorized } from './pages/StatusPage';

// Signed-in pages load on demand, so each role only downloads its own screens.
const Dashboard = lazy(() => import('./pages/Dashboard'));
const ProfileLayout = lazy(() => import('./pages/profile/ProfileLayout'));
const ProfileDetails = lazy(() => import('./pages/profile/ProfileDetails'));
const ProfilePassword = lazy(() => import('./pages/profile/ProfilePassword'));

const Schools = lazy(() => import('./pages/super-admin/Schools'));
const SchoolLayout = lazy(() => import('./pages/super-admin/school/SchoolLayout'));
const SchoolOverview = lazy(() => import('./pages/super-admin/school/SchoolOverview'));
const SchoolAdmins = lazy(() => import('./pages/super-admin/school/SchoolAdmins'));
const SchoolCurricula = lazy(() => import('./pages/super-admin/school/SchoolCurricula'));
const Curricula = lazy(() => import('./pages/super-admin/Curricula'));
const Users = lazy(() => import('./pages/super-admin/Users'));
const Literacy = lazy(() => import('./pages/super-admin/literacy/Literacy'));
const LiteracyForm = lazy(() => import('./pages/super-admin/literacy/FormDetail'));

const SchoolClasses = lazy(() => import('./pages/school-admin/Classes'));
const Teachers = lazy(() => import('./pages/school-admin/Teachers'));
const Learners = lazy(() => import('./pages/school-admin/Learners'));
const AdminLearnerLayout = lazy(() => import('./pages/school-admin/learner/LearnerLayout'));
// The learner record's tabs, shared by teachers and school admins.
const LearnerOverview = lazy(() => import('./pages/learner/LearnerOverview'));
const LearnerMarks = lazy(() => import('./pages/learner/LearnerMarks'));
const LearnerReading = lazy(() => import('./pages/learner/LearnerReading'));
const LearnerPathway = lazy(() => import('./pages/learner/LearnerPathway'));
const LearnerReport = lazy(() => import('./pages/learner/LearnerReport'));
const LearnerDetails = lazy(() => import('./pages/learner/LearnerDetails'));
const AdminClassLayout = lazy(() => import('./pages/school-admin/class/ClassLayout'));
const AdminClassPeople = lazy(() => import('./pages/school-admin/class/ClassPeople'));
const AdminClassReading = lazy(() => import('./pages/school-admin/class/ClassReading'));
const AdminClassProgress = lazy(() => import('./pages/school-admin/class/ClassProgress'));
const AdminClassGroups = lazy(() => import('./pages/school-admin/class/ClassGroups'));
const ReportsLayout = lazy(() => import('./pages/school-admin/reports/ReportsLayout'));
const MarksReport = lazy(() => import('./pages/school-admin/reports/MarksReport'));
const ReportOverview = lazy(() => import('./pages/school-admin/reports/ReportOverview'));
const ReportClasses = lazy(() => import('./pages/school-admin/reports/ReportClasses'));
const ReportSubjects = lazy(() => import('./pages/school-admin/reports/ReportSubjects'));
const ReportSupport = lazy(() => import('./pages/school-admin/reports/ReportSupport'));
const ReportReading = lazy(() => import('./pages/school-admin/reports/ReportReading'));
const YearEndLayout = lazy(() => import('./pages/school-admin/yearEnd/YearEndLayout'));
const YearEndClasses = lazy(() => import('./pages/school-admin/yearEnd/YearEndClasses'));
const YearEndDecisions = lazy(() => import('./pages/school-admin/yearEnd/YearEndDecisions'));
const YearEndReview = lazy(() => import('./pages/school-admin/yearEnd/YearEndReview'));

const TeacherClasses = lazy(() => import('./pages/teacher/Classes'));
const TeacherClassLayout = lazy(() => import('./pages/teacher/class/ClassLayout'));
const TeacherClassLearners = lazy(() => import('./pages/teacher/class/ClassLearners'));
const TeacherClassMarksheet = lazy(() => import('./pages/teacher/class/ClassMarksheet'));
const TeacherClassAssessments = lazy(() => import('./pages/teacher/class/ClassAssessments'));
const TeacherClassReading = lazy(() => import('./pages/teacher/class/ClassReading'));
const TeacherClassGroups = lazy(() => import('./pages/teacher/class/ClassGroups'));
const TeacherClassProgress = lazy(() => import('./pages/teacher/class/ClassProgressTab'));
const TeacherLearnerLayout = lazy(() => import('./pages/teacher/learner/LearnerLayout'));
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
const PrivacyLayout = lazy(() => import('./pages/school-admin/privacy/PrivacyLayout'));
const PrivacyConsent = lazy(() => import('./pages/school-admin/privacy/PrivacyConsent'));
const PrivacyOfficer = lazy(() => import('./pages/school-admin/privacy/PrivacyOfficer'));
const PrivacyRecords = lazy(() => import('./pages/school-admin/privacy/PrivacyRecords'));

const page = (Component) => (
  <Suspense fallback={<FullPageLoader label="Loading page…" />}>
    <Component />
  </Suspense>
);

// Messages live under each role's own section (/parent/messages, /teacher/messages…).
// Messages in two panes: the list (MessagesLayout) beside whatever is open.
const messageRoutes = [
  <Route key="messages" element={page(MessagesLayout)}>
    <Route path="messages" element={page(Messages)} />
    <Route path="messages/:conversationId" element={page(Conversation)} />
    <Route path="announcements/:announcementId" element={page(Announcement)} />
  </Route>,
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
        <Route path="profile" element={page(ProfileLayout)}>
          <Route index element={page(ProfileDetails)} />
          <Route path="password" element={page(ProfilePassword)} />
        </Route>
        <Route path="unauthorized" element={<Unauthorized />} />

        <Route path="super-admin" element={<ProtectedRoute allowedRoles={['super_admin']} />}>
          <Route path="schools" element={page(Schools)} />
          {/* One school, split into tabs (each its own address; lib/pageKey.js keeps them one page). */}
          <Route path="schools/:schoolId" element={page(SchoolLayout)}>
            <Route index element={page(SchoolOverview)} />
            <Route path="admins" element={page(SchoolAdmins)} />
            <Route path="curricula" element={page(SchoolCurricula)} />
          </Route>
          <Route path="curricula" element={page(Curricula)} />
          <Route path="users" element={page(Users)} />
          <Route path="literacy" element={page(Literacy)} />
          <Route path="literacy/forms/:formId" element={page(LiteracyForm)} />
        </Route>

        <Route path="school-admin" element={<ProtectedRoute allowedRoles={['school_admin']} />}>
          <Route path="classes" element={page(SchoolClasses)} />
          <Route path="classes/:classId" element={page(AdminClassLayout)}>
            <Route index element={page(AdminClassPeople)} />
            <Route path="reading" element={page(AdminClassReading)} />
            <Route path="progress" element={page(AdminClassProgress)} />
            <Route path="groups" element={page(AdminClassGroups)} />
          </Route>
          <Route path="teachers" element={page(Teachers)} />
          <Route path="learners" element={page(Learners)} />
          <Route path="learners/:learnerId" element={page(AdminLearnerLayout)}>
            <Route index element={page(LearnerOverview)} />
            <Route path="marks" element={page(LearnerMarks)} />
            <Route path="reading" element={page(LearnerReading)} />
            <Route path="pathway" element={page(LearnerPathway)} />
            <Route path="report" element={page(LearnerReport)} />
            <Route path="details" element={page(LearnerDetails)} />
          </Route>
          {/* Reports, year end and privacy are split into tabs (lib/pageKey.js keeps each one page). */}
          <Route path="reports" element={page(ReportsLayout)}>
            <Route element={page(MarksReport)}>
              <Route index element={page(ReportOverview)} />
              <Route path="classes" element={page(ReportClasses)} />
              <Route path="subjects" element={page(ReportSubjects)} />
              <Route path="support" element={page(ReportSupport)} />
            </Route>
            <Route path="reading" element={page(ReportReading)} />
          </Route>
          <Route path="year-end" element={page(YearEndLayout)}>
            <Route index element={page(YearEndClasses)} />
            <Route path="decisions" element={page(YearEndDecisions)} />
            <Route path="review" element={page(YearEndReview)} />
          </Route>
          <Route path="privacy" element={page(PrivacyLayout)}>
            <Route index element={page(PrivacyConsent)} />
            <Route path="officer" element={page(PrivacyOfficer)} />
            <Route path="records" element={page(PrivacyRecords)} />
          </Route>
          <Route path="literacy/results/:literacyAssessmentId" element={page(ReadingResult)} />
          {messageRoutes}
        </Route>

        <Route path="parent" element={<ProtectedRoute allowedRoles={['parent']} />}>
          {/* One child, split into tabs (each its own address; lib/pageKey.js keeps them one page). */}
          <Route path="children/:learnerId" element={page(ChildLayout)}>
            <Route index element={page(ChildOverview)} />
            <Route path="subjects" element={page(ChildSubjects)} />
            <Route path="reading" element={page(ChildReading)} />
            <Route path="phonics" element={page(ChildPhonics)} />
            <Route path="report" element={page(ChildReport)} />
            <Route path="comments" element={page(ChildComments)} />
          </Route>
          <Route path="children/:learnerId/games" element={page(ParentGames)} />
          <Route path="games" element={page(ParentGamesHome)} />
          <Route path="privacy" element={page(ParentPrivacy)} />
          {messageRoutes}
        </Route>

        <Route path="teacher" element={<ProtectedRoute allowedRoles={['teacher']} />}>
          <Route path="classes" element={page(TeacherClasses)} />
          {/* One class, split into tabs (each its own address; lib/pageKey.js keeps them one page). */}
          <Route path="classes/:classId" element={page(TeacherClassLayout)}>
            <Route index element={page(TeacherClassLearners)} />
            <Route path="marks" element={page(TeacherClassMarksheet)} />
            <Route path="assessments" element={page(TeacherClassAssessments)} />
            <Route path="reading" element={page(TeacherClassReading)} />
            <Route path="groups" element={page(TeacherClassGroups)} />
            <Route path="progress" element={page(TeacherClassProgress)} />
          </Route>
          <Route path="learners/:learnerId" element={page(TeacherLearnerLayout)}>
            <Route index element={page(LearnerOverview)} />
            <Route path="marks" element={page(LearnerMarks)} />
            <Route path="reading" element={page(LearnerReading)} />
            <Route path="pathway" element={page(LearnerPathway)} />
            <Route path="report" element={page(LearnerReport)} />
            <Route path="details" element={page(LearnerDetails)} />
          </Route>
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
