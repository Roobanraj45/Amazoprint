'use client';

import React, { useState } from 'react';
import {
  FlaskConical,
  ShieldCheck,
  MessageSquare,
  Mail,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Landmark,
  FileCheck2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

type TabKey = 'stampmitra' | 'twofactor' | 'bytelabs';

export default function AdminApiTestPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<TabKey>('stampmitra');
  const [mode, setMode] = useState<'dummy' | 'live'>('dummy');
  const [loading, setLoading] = useState(false);
  const [lastResult, setLastResult] = useState<any>(null);

  // StampMitra states
  const [gstin, setGstin] = useState('29ABCDE1234F1Z5');
  const [accountNumber, setAccountNumber] = useState('000123456789');
  const [ifsc, setIfsc] = useState('ICIC0001234');
  const [accountName, setAccountName] = useState('Ravi Kumar');
  const [accountPhone, setAccountPhone] = useState('9876543210');

  // 2Factor states
  const [smsPhone, setSmsPhone] = useState('9876543210');
  const [smsOtp, setSmsOtp] = useState('482910');
  const [smsEventType, setSmsEventType] = useState('order_update');
  const [smsOrderId, setSmsOrderId] = useState('ORD-1001');
  const [smsAmount, setSmsAmount] = useState('1499.00');

  // ByteLabs states
  const [emailTo, setEmailTo] = useState('customer@example.com');
  const [emailTemplate, setEmailTemplate] = useState('customer_registration');
  const [emailName, setEmailName] = useState('Rooban');
  const [emailOrderId, setEmailOrderId] = useState('ORD-1001');
  const [emailAmount, setEmailAmount] = useState('1499.00');

  const runTest = async (service: string, payload: Record<string, any>) => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/dummy-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service, mode, payload }),
      });
      const data = await res.json();
      setLastResult({ httpStatus: res.status, ...data });

      if (res.ok && data.success) {
        toast({
          title: `${mode === 'dummy' ? 'Dummy' : 'Live'} API Test Passed`,
          description: `Completed in ${data.latencyMs ?? 0}ms`,
        });
      } else {
        toast({
          variant: 'destructive',
          title: 'API Test Returned Error',
          description: data?.response?.message || data?.error || 'Check response inspector.',
        });
      }
    } catch (err: any) {
      toast({
        variant: 'destructive',
        title: 'Request Failed',
        description: err?.message || 'Could not reach test endpoint.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[1400px] mx-auto p-4 md:p-6 space-y-6 pb-20">
      {/* Header */}
      <div className="rounded-[2rem] bg-gradient-to-r from-slate-900 via-indigo-950 to-violet-950 text-white p-6 md:p-8 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
            <FlaskConical className="w-6 h-6 text-amber-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl md:text-2xl font-black tracking-tight">
                Admin API Test Sandbox
              </h1>
              <Badge className="rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 text-[10px]">
                {mode === 'dummy' ? 'Dummy / Mock Mode' : 'Live Mode'}
              </Badge>
            </div>
            <p className="text-xs md:text-sm text-slate-300 mt-0.5">
              Test StampMitra (GST &amp; Bank), 2Factor SMS, and ByteLabs Email payloads before going live.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-white/10 p-1.5 rounded-full border border-white/10">
          {(['dummy', 'live'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn(
                'px-4 py-1.5 rounded-full text-xs font-bold capitalize transition-all',
                mode === m
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-white/75 hover:text-white'
              )}
            >
              {m === 'dummy' ? 'Dummy Test' : 'Live Keys'}
            </button>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'stampmitra', label: 'StampMitra (GST & Bank)', icon: ShieldCheck },
          { id: 'twofactor', label: '2Factor (SMS & OTP)', icon: MessageSquare },
          { id: 'bytelabs', label: 'ByteLabs (Email API)', icon: Mail },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as TabKey)}
            className={cn(
              'inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold border transition-all',
              activeTab === tab.id
                ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            )}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Test Form */}
        <div className="lg:col-span-6 space-y-5">
          {activeTab === 'stampmitra' && (
            <>
              <div className="bg-white rounded-[2rem] border border-slate-200/80 p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="w-5 h-5 text-indigo-600" />
                  <h2 className="text-base font-bold text-slate-900">1. GSTIN Verification Test</h2>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-600">15-Digit GSTIN</Label>
                  <Input
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    placeholder="29ABCDE1234F1Z5"
                    className="rounded-xl"
                  />
                </div>
                <Button
                  type="button"
                  disabled={loading}
                  onClick={() => runTest('stampmitra_gst', { gstin })}
                  className="rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-6"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Send className="w-4 h-4 mr-1.5" />}
                  Test GSTIN API
                </Button>
              </div>

              <div className="bg-white rounded-[2rem] border border-slate-200/80 p-6 shadow-sm space-y-4">
                <div className="flex items-center gap-2">
                  <Landmark className="w-5 h-5 text-emerald-600" />
                  <h2 className="text-base font-bold text-slate-900">2. Bank Account Verification Test</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-600">Account Number</Label>
                    <Input
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-600">IFSC Code</Label>
                    <Input
                      value={ifsc}
                      onChange={(e) => setIfsc(e.target.value.toUpperCase())}
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-600">Beneficiary Name</Label>
                    <Input
                      value={accountName}
                      onChange={(e) => setAccountName(e.target.value)}
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-600">Phone (Optional)</Label>
                    <Input
                      value={accountPhone}
                      onChange={(e) => setAccountPhone(e.target.value)}
                      className="rounded-xl"
                    />
                  </div>
                </div>
                <Button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    runTest('stampmitra_bank', {
                      accountNumber,
                      ifsc,
                      name: accountName,
                      phone: accountPhone,
                    })
                  }
                  className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-6"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Send className="w-4 h-4 mr-1.5" />}
                  Test Bank Account API
                </Button>
              </div>
            </>
          )}

          {activeTab === 'twofactor' && (
            <>
              <div className="bg-white rounded-[2rem] border border-slate-200/80 p-6 shadow-sm space-y-4">
                <h2 className="text-base font-bold text-slate-900">1. Mobile OTP Test</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-600">Mobile Number</Label>
                    <Input
                      value={smsPhone}
                      onChange={(e) => setSmsPhone(e.target.value)}
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-600">OTP Code</Label>
                    <Input
                      value={smsOtp}
                      onChange={(e) => setSmsOtp(e.target.value)}
                      className="rounded-xl"
                    />
                  </div>
                </div>
                <Button
                  type="button"
                  disabled={loading}
                  onClick={() => runTest('twofactor_otp', { phone: smsPhone, otp: smsOtp })}
                  className="rounded-full bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs px-6"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Send className="w-4 h-4 mr-1.5" />}
                  Test 2Factor OTP
                </Button>
              </div>

              <div className="bg-white rounded-[2rem] border border-slate-200/80 p-6 shadow-sm space-y-4">
                <h2 className="text-base font-bold text-slate-900">2. Transactional SMS Test</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-600">Event Type</Label>
                    <Select value={smsEventType} onValueChange={setSmsEventType}>
                      <SelectTrigger className="rounded-xl">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="order_update">Order Update</SelectItem>
                        <SelectItem value="payment_success">Payment Notification</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-600">Mobile Number</Label>
                    <Input
                      value={smsPhone}
                      onChange={(e) => setSmsPhone(e.target.value)}
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-600">Order ID</Label>
                    <Input
                      value={smsOrderId}
                      onChange={(e) => setSmsOrderId(e.target.value)}
                      className="rounded-xl"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-bold text-slate-600">Amount (₹)</Label>
                    <Input
                      value={smsAmount}
                      onChange={(e) => setSmsAmount(e.target.value)}
                      className="rounded-xl"
                    />
                  </div>
                </div>
                <Button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    runTest('twofactor_sms', {
                      phone: smsPhone,
                      eventType: smsEventType,
                      orderId: smsOrderId,
                      amount: smsAmount,
                    })
                  }
                  className="rounded-full bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-6"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Send className="w-4 h-4 mr-1.5" />}
                  Test Transactional SMS
                </Button>
              </div>
            </>
          )}

          {activeTab === 'bytelabs' && (
            <div className="bg-white rounded-[2rem] border border-slate-200/80 p-6 shadow-sm space-y-4">
              <h2 className="text-base font-bold text-slate-900">ByteLabs Email Template Test</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs font-bold text-slate-600">Email Template</Label>
                  <Select value={emailTemplate} onValueChange={setEmailTemplate}>
                    <SelectTrigger className="rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="customer_registration">Customer Registration Successful</SelectItem>
                      <SelectItem value="vendor_registration">Vendor Registration Confirmation</SelectItem>
                      <SelectItem value="order_confirmation">Order Confirmation</SelectItem>
                      <SelectItem value="payment_successful">Payment Successful</SelectItem>
                      <SelectItem value="order_shipped">Order Shipped</SelectItem>
                      <SelectItem value="order_delivered">Order Delivered</SelectItem>
                      <SelectItem value="password_reset">Password Reset</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-600">Recipient Email</Label>
                  <Input
                    value={emailTo}
                    onChange={(e) => setEmailTo(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-600">Recipient Name</Label>
                  <Input
                    value={emailName}
                    onChange={(e) => setEmailName(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-600">Order ID</Label>
                  <Input
                    value={emailOrderId}
                    onChange={(e) => setEmailOrderId(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold text-slate-600">Amount (₹)</Label>
                  <Input
                    value={emailAmount}
                    onChange={(e) => setEmailAmount(e.target.value)}
                    className="rounded-xl"
                  />
                </div>
              </div>
              <Button
                type="button"
                disabled={loading}
                onClick={() =>
                  runTest('bytelabs_email', {
                    to: emailTo,
                    template: emailTemplate,
                    name: emailName,
                    orderId: emailOrderId,
                    amount: emailAmount,
                  })
                }
                className="rounded-full bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs px-6"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Send className="w-4 h-4 mr-1.5" />}
                Test Email API
              </Button>
            </div>
          )}
        </div>

        {/* Right: JSON Request & Response Inspector */}
        <div className="lg:col-span-6">
          <div className="bg-slate-950 text-slate-100 rounded-[2rem] p-6 shadow-xl border border-slate-800 h-full min-h-[420px] flex flex-col">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                {lastResult ? (
                  lastResult.success ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-400" />
                  )
                ) : (
                  <FlaskConical className="w-4 h-4 text-slate-400" />
                )}
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  API Response Inspector
                </span>
              </div>

              {lastResult && (
                <div className="flex items-center gap-2 text-[11px]">
                  <Badge className="bg-slate-800 text-slate-200 border-slate-700">
                    HTTP {lastResult.httpStatus}
                  </Badge>
                  {lastResult.latencyMs !== undefined && (
                    <Badge className="bg-slate-800 text-emerald-300 border-slate-700">
                      {lastResult.latencyMs}ms
                    </Badge>
                  )}
                </div>
              )}
            </div>

            <div className="flex-1 overflow-auto pt-4">
              {lastResult ? (
                <pre className="text-xs leading-relaxed font-mono text-emerald-200 whitespace-pre-wrap break-words">
                  {JSON.stringify(lastResult, null, 2)}
                </pre>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 py-16">
                  <FlaskConical className="w-10 h-10 mb-3 opacity-40" />
                  <p className="text-sm font-semibold text-slate-300">
                    Run any API test on the left
                  </p>
                  <p className="text-xs mt-1 max-w-xs">
                    The simulated or live request payload, HTTP status, latency, and JSON response will appear here.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
