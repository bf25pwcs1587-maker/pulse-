import { useState } from 'react';

interface UmlClassBoxProps {
  x: number;
  y: number;
  w: number;
  h: number;
  stereotype?: string;
  name: string;
  fields: string[];
  methods: string[];
  highlight?: boolean;
}

function UmlClassBox({
  x,
  y,
  w,
  h,
  stereotype,
  name,
  fields,
  methods,
  highlight = false,
}: UmlClassBoxProps) {
  const headerHeight = stereotype ? 42 : 28;
  const fieldStart = y + headerHeight;
  const fieldHeight = Math.max(fields.length * 15 + 10, 22);
  const methodStart = fieldStart + fieldHeight;

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill={highlight ? '#EFF6FF' : '#FFFFFF'}
        stroke={highlight ? '#1E3A8A' : '#44403C'}
        strokeWidth={highlight ? 1.6 : 1.2}
      />
      <line
        x1={x}
        y1={fieldStart}
        x2={x + w}
        y2={fieldStart}
        stroke={highlight ? '#1E3A8A' : '#44403C'}
        strokeWidth="1"
      />
      <line
        x1={x}
        y1={methodStart}
        x2={x + w}
        y2={methodStart}
        stroke={highlight ? '#1E3A8A' : '#44403C'}
        strokeWidth="1"
      />
      {stereotype && (
        <text
          x={x + w / 2}
          y={y + 14}
          textAnchor="middle"
          fontSize="10"
          fill="#57534E"
          fontFamily="IBM Plex Mono, monospace"
        >
          {stereotype}
        </text>
      )}
      <text
        x={x + w / 2}
        y={stereotype ? y + 32 : y + 19}
        textAnchor="middle"
        fontSize="11"
        fontWeight="600"
        fill="#1C1917"
      >
        {name}
      </text>
      {fields.map((field, idx) => (
        <text
          key={field}
          x={x + 8}
          y={fieldStart + 16 + idx * 15}
          fontSize="10"
          fill="#44403C"
          fontFamily="IBM Plex Mono, monospace"
        >
          {field}
        </text>
      ))}
      {methods.map((method, idx) => (
        <text
          key={method}
          x={x + 8}
          y={methodStart + 16 + idx * 15}
          fontSize="10"
          fill="#1C1917"
          fontFamily="IBM Plex Mono, monospace"
        >
          {method}
        </text>
      ))}
    </g>
  );
}

function UmlDefs() {
  return (
    <defs>
      <marker
        id="uml-realize"
        viewBox="0 0 12 12"
        refX="11"
        refY="6"
        markerWidth="10"
        markerHeight="10"
        orient="auto-start-reverse"
      >
        <path d="M 1 1 L 11 6 L 1 11 Z" fill="#FFFFFF" stroke="#44403C" strokeWidth="1.2" />
      </marker>
      <marker
        id="uml-use"
        viewBox="0 0 10 10"
        refX="9"
        refY="5"
        markerWidth="7"
        markerHeight="7"
        orient="auto-start-reverse"
      >
        <path d="M 1 1 L 9 5 L 1 9" fill="none" stroke="#44403C" strokeWidth="1.3" />
      </marker>
    </defs>
  );
}

export function SinglePatternUml({ patternId }: { patternId: string }) {
  if (patternId === 'pattern-factory') {
    return (
      <svg
        viewBox="0 0 700 250"
        className="w-full h-auto"
        role="img"
        aria-label="Factory Method UML Class Diagram for NotificationDispatcherFactory"
      >
        <UmlDefs />
        <UmlClassBox
          x={20}
          y={20}
          w={235}
          h={92}
          name="NotificationDispatcherFactory"
          fields={['- smsConfig: TwilioCfg']}
          methods={['+ createNotifier(ch): Notifier']}
          highlight
        />
        <UmlClassBox
          x={380}
          y={16}
          w={230}
          h={94}
          stereotype="<<interface>>"
          name="Notifier"
          fields={['- channel: ChannelType']}
          methods={['+ send(patient, msg): Promise']}
          highlight
        />
        <line
          x1="255"
          y1="66"
          x2="380"
          y2="66"
          stroke="#44403C"
          strokeWidth="1.2"
          strokeDasharray="5 4"
          markerEnd="url(#uml-use)"
        />
        <text x="317" y="58" textAnchor="middle" fontSize="10" fill="#57534E" fontFamily="IBM Plex Mono, monospace">
          &lt;&lt;creates&gt;&gt;
        </text>

        <UmlClassBox
          x={170}
          y={150}
          w={165}
          h={86}
          name="SmsReminderNotifier"
          fields={['- twilioSid: string']}
          methods={['+ send(p, msg): void']}
        />
        <UmlClassBox
          x={355}
          y={150}
          w={165}
          h={86}
          name="EmailReminderNotifier"
          fields={['- smtpHost: string']}
          methods={['+ send(p, msg): void']}
        />
        <UmlClassBox
          x={535}
          y={150}
          w={150}
          h={86}
          name="InAppPushNotifier"
          fields={['- socketHub: Hub']}
          methods={['+ send(p, msg): void']}
        />

        <path d="M 252 150 L 252 130 L 495 130 L 495 110" fill="none" stroke="#44403C" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#uml-realize)" />
        <path d="M 437 150 L 437 130 L 495 130" fill="none" stroke="#44403C" strokeWidth="1.2" strokeDasharray="4 3" />
        <path d="M 610 150 L 610 130 L 495 130" fill="none" stroke="#44403C" strokeWidth="1.2" strokeDasharray="4 3" />
      </svg>
    );
  }

  if (patternId === 'pattern-adapter') {
    return (
      <svg
        viewBox="0 0 700 250"
        className="w-full h-auto"
        role="img"
        aria-label="Adapter UML Class Diagram for PaymentGatewayAdapter"
      >
        <UmlDefs />
        <UmlClassBox
          x={20}
          y={26}
          w={185}
          h={86}
          name="BillingService"
          fields={['- processor: PaymentProc']}
          methods={['+ settleCoPay(id): Receipt']}
        />
        <UmlClassBox
          x={260}
          y={18}
          w={230}
          h={98}
          stereotype="<<interface>>"
          name="PaymentProcessor"
          fields={['- currency: "PKR"']}
          methods={['+ charge(intent): Receipt', '+ verifyWebhook(req): bool']}
          highlight
        />
        <line x1="205" y1="68" x2="260" y2="68" stroke="#44403C" strokeWidth="1.2" markerEnd="url(#uml-use)" />

        <UmlClassBox
          x={185}
          y={152}
          w={195}
          h={86}
          name="JazzCashAdapter"
          fields={['- sdk: JazzCashClient']}
          methods={['+ charge(intent): Receipt']}
          highlight
        />
        <UmlClassBox
          x={405}
          y={152}
          w={205}
          h={86}
          name="StripeSandboxAdapter"
          fields={['- stripe: StripeSDK']}
          methods={['+ charge(intent): Receipt']}
          highlight
        />
        <path d="M 282 152 L 282 132 L 375 132 L 375 116" fill="none" stroke="#44403C" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#uml-realize)" />
        <path d="M 508 152 L 508 132 L 375 132" fill="none" stroke="#44403C" strokeWidth="1.2" strokeDasharray="4 3" />
      </svg>
    );
  }

  if (patternId === 'pattern-strategy') {
    return (
      <svg
        viewBox="0 0 700 250"
        className="w-full h-auto"
        role="img"
        aria-label="Strategy UML Class Diagram for ConsultationFeeStrategy"
      >
        <UmlDefs />
        <UmlClassBox
          x={20}
          y={24}
          w={215}
          h={92}
          name="BillingContext"
          fields={['- strategy: FeeStrategy']}
          methods={['+ setStrategy(s): void', '+ computeFee(ctx): FeeDTO']}
        />
        <UmlClassBox
          x={315}
          y={16}
          w={270}
          h={98}
          stereotype="<<interface>>"
          name="ConsultationFeeStrategy"
          fields={['- baseFeePkr: number']}
          methods={['+ calculateFee(ctx): FeeBreakdown']}
          highlight
        />
        <line x1="235" y1="68" x2="315" y2="68" stroke="#44403C" strokeWidth="1.2" markerEnd="url(#uml-use)" />

        <UmlClassBox
          x={115}
          y={152}
          w={180}
          h={84}
          name="StandardVisitFeeStrategy"
          fields={['- flatFee = 2000']}
          methods={['+ calculateFee(ctx)']}
        />
        <UmlClassBox
          x={310}
          y={152}
          w={185}
          h={84}
          name="InsuranceCopayFeeStrategy"
          fields={['- coveragePct = 0.70']}
          methods={['+ calculateFee(ctx)']}
        />
        <UmlClassBox
          x={510}
          y={152}
          w={175}
          h={84}
          name="EmergencyTriageFeeStrategy"
          fields={['- upfrontFee = 0']}
          methods={['+ calculateFee(ctx)']}
        />
        <path d="M 205 152 L 205 132 L 450 132 L 450 114" fill="none" stroke="#44403C" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#uml-realize)" />
        <path d="M 402 152 L 402 132 L 450 132" fill="none" stroke="#44403C" strokeWidth="1.2" strokeDasharray="4 3" />
        <path d="M 597 152 L 597 132 L 450 132" fill="none" stroke="#44403C" strokeWidth="1.2" strokeDasharray="4 3" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 700 250"
      className="w-full h-auto"
      role="img"
      aria-label="State Pattern UML Class Diagram for AppointmentLifecycleState"
    >
      <UmlDefs />
      <UmlClassBox
        x={20}
        y={20}
        w={220}
        h={98}
        name="AppointmentContext"
        fields={['- state: AppointmentState', '- slotLockKey: string']}
        methods={['+ confirm() / checkIn()', '+ cancel() / complete()']}
        highlight
      />
      <UmlClassBox
        x={320}
        y={14}
        w={265}
        h={104}
        stereotype="<<interface>>"
        name="AppointmentState"
        fields={['+ code: AppointmentStatus']}
        methods={['+ confirm(ctx): void', '+ checkIn(ctx): void', '+ cancel(ctx): void']}
        highlight
      />
      <line x1="240" y1="68" x2="320" y2="68" stroke="#44403C" strokeWidth="1.2" markerEnd="url(#uml-use)" />

      <UmlClassBox
        x={60}
        y={154}
        w={145}
        h={82}
        name="RequestedState"
        fields={['code = REQUESTED']}
        methods={['+ confirm() / cancel()']}
      />
      <UmlClassBox
        x={220}
        y={154}
        w={145}
        h={82}
        name="ConfirmedState"
        fields={['code = CONFIRMED']}
        methods={['+ checkIn() / cancel()']}
      />
      <UmlClassBox
        x={380}
        y={154}
        w={145}
        h={82}
        name="CheckedInState"
        fields={['code = CHECKED_IN']}
        methods={['+ complete()']}
      />
      <UmlClassBox
        x={540}
        y={154}
        w={145}
        h={82}
        name="CancelledState"
        fields={['code = CANCELLED']}
        methods={['+ checkIn() -> throws']}
      />
      <path d="M 132 154 L 132 134 L 452 134 L 452 118" fill="none" stroke="#44403C" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#uml-realize)" />
      <path d="M 292 154 L 292 134 L 452 134" fill="none" stroke="#44403C" strokeWidth="1.2" strokeDasharray="4 3" />
      <path d="M 452 154 L 452 134" fill="none" stroke="#44403C" strokeWidth="1.2" strokeDasharray="4 3" />
      <path d="M 612 154 L 612 134 L 452 134" fill="none" stroke="#44403C" strokeWidth="1.2" strokeDasharray="4 3" />
    </svg>
  );
}

export function UmlPatternGallery() {
  const [activeId, setActiveId] = useState<string>('pattern-factory');
  const patterns = [
    { id: 'pattern-factory', label: 'Factory Method' },
    { id: 'pattern-adapter', label: 'Adapter' },
    { id: 'pattern-strategy', label: 'Strategy' },
    { id: 'pattern-state', label: 'State' },
  ];

  return (
    <div className="border border-[#E5E0D8] bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E0D8] pb-4 mb-5">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#78716C]">
            Interactive UML Class Inspector
          </p>
          <h3 className="text-xl font-semibold text-[#1C1917] mt-1">
            PulseCare OPD Design Pattern Class Diagrams
          </h3>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {patterns.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActiveId(p.id)}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                activeId === p.id
                  ? 'bg-[#1E3A8A] text-white'
                  : 'bg-[#FAF8F4] border border-[#D6CEBE] text-[#44403C] hover:border-[#1E3A8A]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <SinglePatternUml patternId={activeId} />
    </div>
  );
}
