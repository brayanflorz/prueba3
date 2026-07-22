const fs = require('fs');
const sidebarContent = fs.readFileSync('C:/Users/useru/.gemini/antigravity/brain/1e23f152-d478-4b00-bda3-417fbfb0ac55/scratch/old_sidebar.txt', 'utf8');

const componentCode = `import { LayoutDashboard, Building, Sliders, XCircle } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export function AdminSidebar(props: any) {
  const { isMobileMenuOpen, setIsMobileMenuOpen, adminTab, setAdminTab } = props;
  const { compliancePendingUsers, loans, investments, users, cajas, referrals } = useAppStore();

  return (
    <>
${sidebarContent.split('\n').map(l => '      ' + l).join('\n')}
    </>
  );
}
`;

fs.writeFileSync('src/components/admin/AdminSidebar.tsx', componentCode);
console.log('AdminSidebar created');
