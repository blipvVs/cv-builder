import type { ResumeData, ThemeConfig } from '@/types/resume'
import {
  BannerTemplate,
  CompactTemplate,
  EditorialTemplate,
  ExecutiveTemplate,
  ModernTemplate,
  SidebarTemplate,
  SwissTemplate,
  TimelineTemplate,
} from '@/components/templates'

export function DocumentRenderer({ data, theme }: { data: ResumeData; theme: ThemeConfig }) {
  switch (theme.template) {
    case 'modern':
      return <ModernTemplate data={data} theme={theme} />
    case 'sidebar':
      return <SidebarTemplate data={data} theme={theme} />
    case 'swiss':
      return <SwissTemplate data={data} theme={theme} />
    case 'compact':
      return <CompactTemplate data={data} theme={theme} />
    case 'banner':
      return <BannerTemplate data={data} theme={theme} />
    case 'editorial':
      return <EditorialTemplate data={data} theme={theme} />
    case 'timeline':
      return <TimelineTemplate data={data} theme={theme} />
    case 'executive':
    default:
      return <ExecutiveTemplate data={data} theme={theme} />
  }
}
