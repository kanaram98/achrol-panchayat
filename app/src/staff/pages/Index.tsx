// /staff: send each member to their own starting screen.
import { Navigate } from 'react-router';
import { homeOf, useMe } from '../auth';

export default function StaffIndex() {
  return <Navigate to={homeOf(useMe())} replace />;
}
