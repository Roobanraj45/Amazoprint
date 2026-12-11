import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';

const ADMIN_ROLES = ['admin', 'super_admin', 'company_admin'];

type ServiceType =
  | 'stampmitra_gst'
  | 'stampmitra_bank'
  | 'twofactor_otp'
  | 'twofactor_sms'
  | 'bytelabs_email';

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  try {
    const session = await getSession();
    if (!session?.sub || !ADMIN_ROLES.includes(session.role)) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const service = body?.service as ServiceType;
    const mode = body?.mode === 'live' ? 'live' : 'dummy';
    const payload = body?.payload || {};

    if (!service) {
      return NextResponse.json({ success: false, error: 'Missing service parameter' }, { status: 400 });
    }

    // ── DUMMY / SANDBOX MODE ─────────────────────────────────────────────────
    if (mode === 'dummy') {
      await new Promise((r) => setTimeout(r, 250));

      if (service === 'stampmitra_gst') {
        const gstin = String(payload.gstin || '').trim().toUpperCase();
        const valid = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin);
        if (!valid) {
          return NextResponse.json(
            {
              success: false,
              mode: 'dummy',
              latencyMs: Date.now() - startedAt,
              request: { url: 'https://api-b2b.stampmitra.in/v1/verify/gstin', body: { gstin } },
              response: {
                status: 400,
                code: 'BAD_REQUEST',
                message: 'Invalid 15-character GSTIN format (e.g. 29ABCDE1234F1Z5).',
              },
            },
            { status: 400 }
          );
        }

        return NextResponse.json({
          success: true,
          mode: 'dummy',
          latencyMs: Date.now() - startedAt,
          request: { url: 'https://api-b2b.stampmitra.in/v1/verify/gstin', body: { gstin } },
          response: {
            status: 'success',
            data: {
              gstin,
              legalName: 'AMAZOPRINT CREATIVE SOLUTIONS PVT LTD',
              tradeName: 'AmazoPrint Press',
              registrationStatus: 'Active',
              taxpayerType: 'Regular',
              stateJurisdiction: 'Tamil Nadu',
              registrationDate: '2021-07-15',
            },
          },
        });
      }

      if (service === 'stampmitra_bank') {
        const accountNumber = String(payload.accountNumber || '').trim();
        const ifsc = String(payload.ifsc || '').trim().toUpperCase();
        const name = String(payload.name || '').trim();
        const phone = String(payload.phone || '').trim();

        if (accountNumber.length < 6 || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
          return NextResponse.json(
            {
              success: false,
              mode: 'dummy',
              latencyMs: Date.now() - startedAt,
              request: {
                url: 'https://api-b2b.stampmitra.in/v1/verify/bank-account',
                body: { accountNumber, ifsc, name, phone },
              },
              response: {
                status: 400,
                code: 'BAD_REQUEST',
                message: 'Invalid account number or 11-character IFSC code (e.g. ICIC0001234).',
              },
            },
            { status: 400 }
          );
        }

        return NextResponse.json({
          success: true,
          mode: 'dummy',
          latencyMs: Date.now() - startedAt,
          request: {
            url: 'https://api-b2b.stampmitra.in/v1/verify/bank-account',
            body: { accountNumber, ifsc, name, phone },
          },
          response: {
            status: 'success',
            data: {
              accountExists: true,
              accountNumber,
              ifsc,
              beneficiaryName: name || 'RAVI KUMAR',
              nameMatchScore: 98,
              bankName: 'ICICI BANK LIMITED',
              branch: 'CHENNAI MAIN',
              utr: `SM${Date.now().toString().slice(-10)}`,
            },
          },
        });
      }

      if (service === 'twofactor_otp') {
        const phone = String(payload.phone || '').replace(/\D/g, '').slice(-10);
        const otp = String(payload.otp || Math.floor(100000 + Math.random() * 900000));
        if (!/^[6-9]\d{9}$/.test(phone)) {
          return NextResponse.json(
            {
              success: false,
              mode: 'dummy',
              latencyMs: Date.now() - startedAt,
              response: { Status: 'Error', Details: 'Invalid 10-digit Indian mobile number.' },
            },
            { status: 400 }
          );
        }

        return NextResponse.json({
          success: true,
          mode: 'dummy',
          latencyMs: Date.now() - startedAt,
          request: {
            url: `https://2factor.in/API/V1/{API_KEY}/SMS/+91${phone}/${otp}/AMAZO_OTP`,
          },
          response: {
            Status: 'Success',
            Details: `DUMMY-SESSION-${Date.now()}`,
            simulatedOtp: otp,
          },
        });
      }

      if (service === 'twofactor_sms') {
        const phone = String(payload.phone || '').replace(/\D/g, '').slice(-10);
        const eventType = String(payload.eventType || 'order_update');
        const orderId = String(payload.orderId || 'ORD-1001');
        const amount = String(payload.amount || '1499.00');

        if (!/^[6-9]\d{9}$/.test(phone)) {
          return NextResponse.json(
            {
              success: false,
              mode: 'dummy',
              latencyMs: Date.now() - startedAt,
              response: { Status: 'Error', Details: 'Invalid 10-digit Indian mobile number.' },
            },
            { status: 400 }
          );
        }

        const templateName =
          eventType === 'payment_success' ? 'AMAZO_PAYMENT_SUCCESS' : 'AMAZO_ORDER_UPDATE';
        const previewText =
          eventType === 'payment_success'
            ? `Payment of Rs.${amount} received for Order #${orderId}. Thank you for choosing AmazoPrint!`
            : `Your AmazoPrint Order #${orderId} status has been updated. Track live in your dashboard.`;

        return NextResponse.json({
          success: true,
          mode: 'dummy',
          latencyMs: Date.now() - startedAt,
          request: {
            url: 'https://2factor.in/API/V1/{API_KEY}/ADDON_SERVICES/SEND/TSMS',
            body: {
              From: 'AMAZOP',
              To: phone,
              TemplateName: templateName,
              VAR1: orderId,
              VAR2: amount,
            },
          },
          response: {
            Status: 'Success',
            Details: `DUMMY-TSMS-${Date.now()}`,
            previewText,
          },
        });
      }

      if (service === 'bytelabs_email') {
        const to = String(payload.to || '').trim();
        const template = String(payload.template || 'customer_registration');
        const recipientName = String(payload.name || 'Customer');
        const orderId = String(payload.orderId || 'ORD-1001');
        const amount = String(payload.amount || '1499.00');

        if (!to.includes('@')) {
          return NextResponse.json(
            {
              success: false,
              mode: 'dummy',
              latencyMs: Date.now() - startedAt,
              response: { error: 'Valid recipient email address is required.' },
            },
            { status: 400 }
          );
        }

        const templates: Record<string, { subject: string; summary: string }> = {
          customer_registration: {
            subject: 'Welcome to AmazoPrint — Registration Successful',
            summary: `Hi ${recipientName}, your AmazoPrint customer account is now active.`,
          },
          vendor_registration: {
            subject: 'AmazoPrint Press Partner — Registration Confirmed',
            summary: `Hi ${recipientName}, your vendor/print-press registration has been received.`,
          },
          order_confirmation: {
            subject: `Order Confirmed (#${orderId}) — AmazoPrint`,
            summary: `Hi ${recipientName}, we have received your order #${orderId}.`,
          },
          payment_successful: {
            subject: `Payment Receipt ₹${amount} (#${orderId}) — AmazoPrint`,
            summary: `Hi ${recipientName}, your payment of ₹${amount} for #${orderId} succeeded.`,
          },
          order_shipped: {
            subject: `Order Shipped (#${orderId}) — AmazoPrint`,
            summary: `Good news ${recipientName}! Your order #${orderId} has been dispatched.`,
          },
          order_delivered: {
            subject: `Order Delivered (#${orderId}) — AmazoPrint`,
            summary: `Your order #${orderId} has been delivered. Thank you for printing with us!`,
          },
          password_reset: {
            subject: 'Reset Your AmazoPrint Password',
            summary: `Hi ${recipientName}, click the secure link to reset your password.`,
          },
        };

        const picked = templates[template] || templates.customer_registration;

        return NextResponse.json({
          success: true,
          mode: 'dummy',
          latencyMs: Date.now() - startedAt,
          request: {
            url: process.env.BYTELABS_EMAIL_API_URL || 'https://api.bytelabs.co.in/v1/email/send',
            body: {
              to,
              subject: picked.subject,
              template,
              variables: { name: recipientName, orderId, amount },
            },
          },
          response: {
            status: 'queued_dummy',
            messageId: `bl_dummy_${Date.now()}`,
            subject: picked.subject,
            previewText: picked.summary,
          },
        });
      }
    }

    // ── LIVE MODE ────────────────────────────────────────────────────────────
    if (service === 'stampmitra_gst' || service === 'stampmitra_bank') {
      const apiKey = process.env.STAMPMITRA_API_KEY;
      if (!apiKey) {
        return NextResponse.json(
          { success: false, error: 'STAMPMITRA_API_KEY is not configured in .env' },
          { status: 400 }
        );
      }
      const endpoint =
        service === 'stampmitra_gst'
          ? 'https://api-b2b.stampmitra.in/v1/verify/gstin'
          : 'https://api-b2b.stampmitra.in/v1/verify/bank-account';
      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const data = await upstream.json().catch(() => ({}));
      return NextResponse.json(
        {
          success: upstream.ok,
          mode: 'live',
          latencyMs: Date.now() - startedAt,
          response: data,
        },
        { status: upstream.status }
      );
    }

    if (service === 'twofactor_otp' || service === 'twofactor_sms') {
      const apiKey = process.env.TWO_FACTOR_API_KEY;
      if (!apiKey) {
        return NextResponse.json(
          { success: false, error: 'TWO_FACTOR_API_KEY is not configured in .env' },
          { status: 400 }
        );
      }
      const phone = String(payload.phone || '').replace(/\D/g, '').slice(-10);
      const otpTemplate = (process.env.TWO_FACTOR_OTP_TEMPLATE || 'OTP').trim();
      const senderId = (process.env.TWO_FACTOR_SENDER_ID || 'AMAZOP').trim();

      const tsmsBody =
        service === 'twofactor_sms'
          ? {
              From: senderId,
              To: phone,
              TemplateName:
                payload.eventType === 'payment_success'
                  ? (process.env.TWO_FACTOR_PAYMENT_TEMPLATE || 'AMAZO_PAYMENT_SUCCESS').trim()
                  : (process.env.TWO_FACTOR_ORDER_TEMPLATE || 'AMAZO_ORDER_UPDATE').trim(),
              VAR1: String(payload.orderId || 'ORD-1001'),
              VAR2: String(payload.amount || '1499.00'),
            }
          : undefined;

      const url =
        service === 'twofactor_otp'
          ? `https://2factor.in/API/V1/${apiKey}/SMS/+91${phone}/${encodeURIComponent(String(payload.otp || '123456'))}/${encodeURIComponent(otpTemplate)}`
          : `https://2factor.in/API/V1/${apiKey}/ADDON_SERVICES/SEND/TSMS`;
      const upstream = await fetch(url, {
        method: service === 'twofactor_otp' ? 'GET' : 'POST',
        headers: service === 'twofactor_sms' ? { 'Content-Type': 'application/json' } : undefined,
        body: tsmsBody ? JSON.stringify(tsmsBody) : undefined,
      });
      const data = await upstream.json().catch(() => ({}));
      return NextResponse.json(
        {
          success: upstream.ok && data?.Status === 'Success',
          mode: 'live',
          latencyMs: Date.now() - startedAt,
          request: {
            url: url.replace(apiKey, '***'),
            body: tsmsBody,
          },
          response: data,
        },
        { status: upstream.status }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: 'Live ByteLabs Email API requires BYTELABS_EMAIL_API_URL and BYTELABS_EMAIL_API_KEY in .env.',
      },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Unexpected error', latencyMs: Date.now() - startedAt },
      { status: 500 }
    );
  }
}
