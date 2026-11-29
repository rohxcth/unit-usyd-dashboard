import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'bg-[#F5F7FA] text-[#718EBF]',
        primary: 'bg-[#E8EDFF] text-[#1814F3]',
        success: 'bg-[#DCF5F1] text-[#16DBAA]',
        warning: 'bg-[#FFF5D9] text-[#FFBB38]',
        danger: 'bg-[#FFE0EB] text-[#FF4B4A]',
        marketing: 'bg-[#FFE0EB] text-[#FF4B4A]',
        sponsorship: 'bg-[#FFF5D9] text-[#FFBB38]',
        events: 'bg-[#E8EDFF] text-[#1814F3]',
        publications: 'bg-[#DCF5F1] text-[#16DBAA]',
        core: 'bg-[#E8EDFF] text-[#718EBF]',
      },
    },
    defaultVariants: { variant: 'default' },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
