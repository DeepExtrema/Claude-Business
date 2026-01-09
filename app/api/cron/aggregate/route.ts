import { NextResponse } from 'next/server'
import { aggregateHourlyData } from '@/lib/cleanup'

export async function GET(req: Request) {
  try {
    // Verify cron secret to prevent unauthorized access
    const authHeader = req.headers.get('authorization')
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const result = await aggregateHourlyData()
    return NextResponse.json(result)
  } catch (error) {
    console.error('Aggregation cron error:', error)
    return NextResponse.json(
      { error: 'Aggregation failed' },
      { status: 500 }
    )
  }
}
