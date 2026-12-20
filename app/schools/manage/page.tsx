import styles from '@/components/schools/School.module.css';
import {auth} from '@clerk/nextjs/server';
import {redirect} from 'next/navigation';
import {organizationWorkspace} from '@/lib/organization-data';
import {accountResponsiblePerson} from '@/lib/responsible-person-server';
import OrganizationDashboardClient from '@/components/organizations/OrganizationDashboardClient';
export const dynamic = 'force-dynamic';
export default async function SchoolManagement() {
  const {userId} = await auth();
  if (!userId) redirect('/sign-in?redirect_url=%2Fschools%2Fmanage');
  const [workspace, responsiblePerson] = await Promise.all([organizationWorkspace(userId, false), accountResponsiblePerson(userId)]);
  return <div data-school-surface="" className={styles.manage}><OrganizationDashboardClient key={userId} schoolsOnly accountId={userId} initialWorkspace={{...workspace, organizations: workspace.organizations.filter(item => item.school_details)}} responsiblePerson={responsiblePerson}/></div>;
}
