'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'

interface Analytics {
  summary: {
    totalRequests: number
    successRequests: number
    errorRequests: number
    errorRate: number
    avgResponseTime: number
    p50ResponseTime: number
    p95ResponseTime: number
    p99ResponseTime: number
  }
  timeSeries: Array<{
    date: string
    requests: number
    errors: number
    avgResponseTime: number
  }>
  topEndpoints: Array<{
    method: string
    path: string
    count: number
    errorRate: number
    avgResponseTime: number
  }>
  statusCodeDistribution: Array<{
    code: number
    count: number
  }>
}

export default function ProjectAnalyticsPage({ params }: { params: { projectId: string } }) {
  const { status } = useSession()
  const router = useRouter()
  const [analytics, setAnalytics] = useState<Analytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [days, setDays] = useState(7)

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login')
    }
  }, [status, router])

  useEffect(() => {
    if (status === 'authenticated') {
      fetchAnalytics()
    }
  }, [status, days])

  const fetchAnalytics = async () => {
    try {
      const res = await fetch(`/api/projects/${params.projectId}/analytics?days=${days}`)
      if (res.ok) {
        const data = await res.json()
        setAnalytics(data)
      }
    } catch (error) {
      console.error('Failed to fetch analytics:', error)
    } finally {
      setLoading(false)
    }
  }

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-600">Loading...</div>
      </div>
    )
  }

  if (!analytics) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-600">No data available</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-8">
              <Link href="/" className="text-2xl font-bold text-primary-600">
                APImetrics
              </Link>
              <Link href="/dashboard" className="text-gray-600 hover:text-gray-900">
                &larr; Back to Projects
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Analytics</h1>
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="px-4 py-2 border border-gray-300 rounded-lg"
          >
            <option value={1}>Last 24 hours</option>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </div>

        <div className="grid grid-cols-4 gap-6 mb-8">
          <div className="bg-white p-6 rounded-xl border border-gray-200">
            <p className="text-gray-600 text-sm mb-1">Total Requests</p>
            <p className="text-3xl font-bold text-gray-900">{analytics.summary.totalRequests.toLocaleString()}</p>
          </div>
          <div className="bg-white p-6 rounded-xl border border-gray-200">
            <p className="text-gray-600 text-sm mb-1">Error Rate</p>
            <p className="text-3xl font-bold text-red-600">{analytics.summary.errorRate.toFixed(2)}%</p>
          </div>
          <div className="bg-white p-6 rounded-xl border border-gray-200">
            <p className="text-gray-600 text-sm mb-1">Avg Response Time</p>
            <p className="text-3xl font-bold text-gray-900">{Math.round(analytics.summary.avgResponseTime)}ms</p>
          </div>
          <div className="bg-white p-6 rounded-xl border border-gray-200">
            <p className="text-gray-600 text-sm mb-1">P95 Response Time</p>
            <p className="text-3xl font-bold text-gray-900">{analytics.summary.p95ResponseTime}ms</p>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl border border-gray-200 mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Request Volume</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={analytics.timeSeries}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tickFormatter={(value) => new Date(value).toLocaleDateString()}
              />
              <YAxis />
              <Tooltip
                labelFormatter={(value) => new Date(value).toLocaleDateString()}
              />
              <Legend />
              <Line type="monotone" dataKey="requests" stroke="#0ea5e9" name="Requests" />
              <Line type="monotone" dataKey="errors" stroke="#ef4444" name="Errors" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white p-6 rounded-xl border border-gray-200 mb-8">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Response Time</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={analytics.timeSeries}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tickFormatter={(value) => new Date(value).toLocaleDateString()}
              />
              <YAxis />
              <Tooltip
                labelFormatter={(value) => new Date(value).toLocaleDateString()}
              />
              <Legend />
              <Line type="monotone" dataKey="avgResponseTime" stroke="#0ea5e9" name="Avg Response Time (ms)" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <div className="bg-white p-6 rounded-xl border border-gray-200">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Top Endpoints</h2>
            <div className="space-y-3">
              {analytics.topEndpoints.slice(0, 5).map((endpoint, i) => (
                <div key={i} className="flex items-center justify-between pb-3 border-b border-gray-100 last:border-0">
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">
                      <span className="text-primary-600 font-mono text-sm">{endpoint.method}</span>{' '}
                      {endpoint.path}
                    </p>
                    <p className="text-sm text-gray-600">
                      {endpoint.count} requests • {Math.round(endpoint.avgResponseTime)}ms avg
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-sm font-medium ${endpoint.errorRate > 5 ? 'text-red-600' : 'text-green-600'}`}>
                      {endpoint.errorRate.toFixed(1)}% errors
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl border border-gray-200">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Status Codes</h2>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={analytics.statusCodeDistribution.slice(0, 5)}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="code" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="#0ea5e9" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </main>
    </div>
  )
}
