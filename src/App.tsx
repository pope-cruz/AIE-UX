import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Admin } from './pages/Admin'
import { AssignmentDetail } from './pages/AssignmentDetail'
import { Assignments } from './pages/Assignments'
import { HowScoresWork } from './pages/HowScoresWork'
import { Join } from './pages/Join'
import { SignIn } from './pages/SignIn'
import { SubmissionDetail } from './pages/SubmissionDetail'
import { StoreProvider, useStore } from './store'

function AppRoutes() {
  const { currentUser } = useStore()
  return (
    <Routes>
      <Route path="/join/:token" element={<Join />} />
      {!currentUser ? (
        <Route path="*" element={<SignIn />} />
      ) : (
        <Route element={<Layout />}>
          <Route index element={<Assignments />} />
          <Route path="assignments/:id" element={<AssignmentDetail />} />
          <Route path="submissions/:id" element={<SubmissionDetail />} />
          <Route path="how-scores-work" element={<HowScoresWork />} />
          <Route
            path="admin"
            element={currentUser.role === 'admin' ? <Admin /> : <Navigate to="/" replace />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      )}
    </Routes>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <HashRouter>
        <AppRoutes />
      </HashRouter>
    </StoreProvider>
  )
}
