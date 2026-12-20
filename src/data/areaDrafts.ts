import "server-only";
import type { Area } from "@/lib/areas";

// Private editorial samples only. Public routes must never fall back to these drafts.
export const areaDrafts: Area[] = [
  {
    key: "salt-lake-county",
    locale: "en",
    slug: "tax-services-salt-lake-county",
    kind: "county",
    name: "Salt Lake County",
    county: "Salt Lake County",
    title: "Salt Lake County business tax services",
    description: "Get tax planning and bookkeeping help for work across Salt Lake County. Compare job costs, track payments and prepare for filing with Union National Tax.",
    heading: "Tax services for Salt Lake County business owners",
    intro: "Running a crew across the valley? We can help you see what each job earns and how much cash to set aside for taxes.",
    localHeading: "One crew, several cities",
    localText: "A remodel in Sandy and a build in West Jordan may share a supplier invoice. Split materials by job and record the work address alongside each invoice. That gives you a way to spot cost overruns before the next estimate.",
    cities: ["Salt Lake City", "South Jordan", "West Jordan", "Sandy", "Draper", "Herriman", "Riverton", "West Valley City"],
    nearby: ["utah-county", "davis-county"],
    faqs: [
      {
        question: "Do I need a separate set of books for every city?",
        answer: "Start by grouping jobs by address within each business. Tell us if different companies own the jobs so we can discuss which records belong together.",
      },
      {
        question: "Where do I check local permit requirements?",
        answer: "Start with the address where the work will happen. Salt Lake County’s permit guide can help you find the appropriate office. Check with the city for work inside city limits.",
      },
    ],
    industry: { label: "Accounting for construction businesses", path: "/industries/construction" },
    resource: {
      label: "Salt Lake County licenses and permits",
      url: "https://www.saltlakecounty.gov/business-licenses-permitting/",
    },
  },
  {
    key: "utah-county",
    locale: "en",
    slug: "tax-services-utah-county",
    kind: "county",
    name: "Utah County",
    county: "Utah County",
    title: "Utah County business tax services",
    description: "Plan for business taxes in Utah County. Organize deposits, contractor costs and outstanding invoices with guidance from our Orem office.",
    heading: "Tax services for Utah County business owners",
    intro: "A busy month can leave little cash for taxes when customers pay late. We help Utah County owners compare earnings with money actually available.",
    localHeading: "Follow the work from deposit to final payment",
    localText: "Say your Lehi client pays a deposit while a Provo project still has an unpaid balance. List the agreed price, payments, supplier bills and remaining work for each job. You can then see which projects will need cash before the next payment arrives.",
    cities: ["Orem", "Lehi", "Saratoga Springs", "Eagle Mountain", "Highland", "Alpine", "Provo", "Draper"],
    nearby: ["salt-lake-county", "lehi", "provo"],
    faqs: [
      {
        question: "Should I include unfinished work in a planning call?",
        answer: "Yes. A list of open projects, deposits and expected finish dates helps us account for costs and payments that may fall in different periods.",
      },
      {
        question: "Can I meet with you in Utah County?",
        answer: "Our office is in Orem. Mention your preference for an office visit when arranging your call so we can confirm availability.",
      },
    ],
    industry: { label: "Construction job costing", path: "/industries/construction" },
  },
  {
    key: "davis-county",
    locale: "en",
    slug: "tax-services-davis-county",
    kind: "county",
    name: "Davis County",
    county: "Davis County",
    title: "Davis County business tax services",
    description: "Compare storefront and online sales in Davis County with bookkeeping and tax planning for independent retailers.",
    heading: "Tax services for Davis County business owners",
    intro: "If you sell in person and online, a bank deposit rarely tells the whole story. We help you trace each payout back to its sales, fees and refunds.",
    localHeading: "Compare storefront sales with online orders",
    localText: "A Layton shop might sell an item online for pickup and process its return at the counter. Keep the original order number with both entries so the refund reaches the right sales report.",
    cities: ["Layton"],
    nearby: ["salt-lake-county", "layton"],
    faqs: [
      {
        question: "How can I avoid counting pickup orders twice?",
        answer: "Compare online order numbers with register receipts. Flag payments recorded in both systems before combining the reports.",
      },
      {
        question: "What if I store inventory at another Davis County address?",
        answer: "Keep a count by location and note transfers between sites. That makes it easier to tell a sale from a stock transfer.",
      },
    ],
    industry: { label: "E-commerce accounting", path: "/industries/e-commerce" },
  },
  {
    key: "lehi",
    locale: "en",
    slug: "tax-services-lehi",
    kind: "city",
    name: "Lehi",
    county: "Utah County",
    title: "Lehi business tax services",
    description: "Review subscription income, annual contracts and estimated taxes for a Lehi software or consulting business.",
    heading: "Tax services for Lehi business owners",
    intro: "We help Lehi founders plan for taxes when clients pay for a year of service up front.",
    localHeading: "Budget for the months after a renewal",
    localText: "A software firm near Thanksgiving Point might collect a large renewal in January but pay support staff all year. Compare contract dates, refund terms and monthly payroll before deciding how much cash is available to hire.",
    cities: [],
    nearby: ["utah-county", "saratoga-springs", "highland-alpine"],
    faqs: [
      {
        question: "What if a customer changes plans halfway through the year?",
        answer: "Keep the original agreement, amendment and any credit memo together so the billing change is easy to trace.",
      },
      {
        question: "Should I bring a subscription report or a bank statement?",
        answer: "Both are useful. The report explains renewals and cancellations, while the bank statement shows when payments cleared.",
      },
    ],
    resource: {
      label: "Lehi business licensing",
      url: "https://www.lehi-ut.gov/business-development/business-licensing/",
    },
  },
  {
    key: "south-jordan",
    locale: "en",
    slug: "tax-services-south-jordan",
    kind: "city",
    name: "South Jordan",
    county: "Salt Lake County",
    title: "South Jordan business tax services",
    description: "Review rental income, repairs and property expenses for your South Jordan portfolio before filing.",
    heading: "Tax services for South Jordan business owners",
    intro: "We help South Jordan property owners see what each rental earns and organize records for tax preparation.",
    localHeading: "Give each property its own record",
    localText: "For a Daybreak rental, keep association statements alongside rent receipts, management reports and project invoices. Record what each contractor did so you can discuss how to treat the work at filing time.",
    cities: [],
    nearby: ["salt-lake-county", "west-jordan", "riverton"],
    faqs: [
      {
        question: "My manager sends one deposit for several properties. Where do I start?",
        answer: "Ask for the owner statement by property. Match rent, management fees and repairs to the combined deposit.",
      },
      {
        question: "How should I document a renovation?",
        answer: "Keep the scope of work, itemized invoices and dates the unit was available to tenants. We can review the project as a whole.",
      },
    ],
    industry: { label: "Real estate tax planning", path: "/industries/real-estate" },
    resource: {
      label: "South Jordan business licenses",
      url: "https://www.sjc.utah.gov/280/Business-Licenses",
    },
  },
  {
    key: "west-jordan",
    locale: "en",
    slug: "tax-services-west-jordan",
    kind: "city",
    name: "West Jordan",
    county: "Salt Lake County",
    title: "West Jordan business tax services",
    description: "Organize supply purchases, service invoices and vehicle records for a West Jordan repair or installation business.",
    heading: "Tax services for West Jordan business owners",
    intro: "We help West Jordan service businesses find the parts, labor and travel costs behind each invoice.",
    localHeading: "Track parts from the shop to the job",
    localText: "If a technician leaves your West Jordan shop with parts for three stops, assign the parts used to each work order. Record unused items returned to the shelf so the next job does not absorb the cost.",
    cities: [],
    nearby: ["salt-lake-county", "south-jordan", "west-valley-city"],
    faqs: [
      {
        question: "How do I track a return visit under warranty?",
        answer: "Link the return visit to the original job and record the extra hours and materials, even if you send no new invoice.",
      },
      {
        question: "What about parts bought on a personal card?",
        answer: "Save the receipt and record the job, payer and any reimbursement so the purchase appears only once.",
      },
    ],
    industry: { label: "Accounting for contractors", path: "/industries/construction" },
    resource: {
      label: "West Jordan business licensing",
      url: "https://www.westjordan.utah.gov/business-licensing/",
    },
  },
  {
    key: "sandy",
    locale: "en",
    slug: "tax-services-sandy",
    kind: "city",
    name: "Sandy",
    county: "Salt Lake County",
    title: "Sandy business tax services",
    description: "Prepare for busy event weekends in Sandy with restaurant bookkeeping, payout reconciliation and tax planning.",
    heading: "Tax services for Sandy business owners",
    intro: "We help Sandy restaurant owners work out what a busy weekend earned after staffing, food and delivery costs.",
    localHeading: "Measure the benefit of a full dining room",
    localText: "On an event night near the stadium, compare dine-in sales and delivery orders with a typical shift. Compare sales after discounts with extra staffing and food costs to decide whether extending hours made sense.",
    cities: [],
    nearby: ["salt-lake-county", "draper", "south-jordan"],
    faqs: [
      {
        question: "Why is my delivery deposit smaller than the orders report?",
        answer: "Compare the payout statement with commissions, customer credits and timing differences. Check which orders rolled into the next payment.",
      },
      {
        question: "How can I compare event nights fairly?",
        answer: "Use the same weekday and service hours when possible. Note promotions or unusual staffing so they do not distort the comparison.",
      },
    ],
    industry: { label: "Restaurant bookkeeping", path: "/industries/restaurants" },
  },
  {
    key: "draper",
    locale: "en",
    slug: "tax-services-draper",
    kind: "city",
    name: "Draper",
    county: "Salt Lake County",
    title: "Draper business tax services",
    description: "Organize business locations, project addresses and tax records for work across Draper’s two counties.",
    heading: "Tax services for Draper business owners",
    intro: "Draper spans Salt Lake and Utah counties. We help businesses keep work locations straight when a single city name covers both.",
    localHeading: "Start with the street address",
    localText: "A Draper contractor may have an office in one county and a job site in the other. Keep the work address, billing address and permit paperwork together. Flag any invoice where those details disagree.",
    cities: [],
    nearby: ["salt-lake-county", "utah-county", "sandy", "lehi"],
    faqs: [
      {
        question: "Which address should I bring to a tax review?",
        answer: "Bring the office, job and delivery addresses, plus the contract. The relevant location depends on the transaction we are reviewing.",
      },
      {
        question: "Does a Draper mailing address identify the county?",
        answer: "The city name alone does not settle it. Check the specific property with the relevant city or county office.",
      },
    ],
    industry: { label: "Tax planning for contractors", path: "/industries/construction" },
    resource: {
      label: "Draper business licenses",
      url: "https://www.draperutah.gov/business-development/business-licenses/",
    },
  },
  {
    key: "herriman",
    locale: "en",
    slug: "tax-services-herriman",
    kind: "city",
    name: "Herriman",
    county: "Salt Lake County",
    title: "Herriman business tax services",
    description: "Plan taxes and cash needs for a Herriman home business moving into its first commercial space.",
    heading: "Tax services for Herriman business owners",
    intro: "Taking a home business into a leased space in Herriman? We help you estimate how the move changes your monthly costs and tax planning.",
    localHeading: "Price the move before signing",
    localText: "Compare your current workspace costs with proposed rent, utilities and insurance. List the security deposit, fixtures and build-out separately to see how much cash you need before opening day.",
    cities: [],
    nearby: ["salt-lake-county", "riverton", "south-jordan"],
    faqs: [
      {
        question: "What if I use both spaces during the move?",
        answer: "Keep start and end dates, bills and a description of how each space was used. We can review the overlap with you.",
      },
      {
        question: "Where can I check whether my license needs updating?",
        answer: "Contact Herriman City with the proposed address and type of work before committing to the space.",
      },
    ],
    resource: {
      label: "Herriman business licenses",
      url: "https://www.herriman.gov/licenses",
    },
  },
  {
    key: "saratoga-springs",
    locale: "en",
    slug: "tax-services-saratoga-springs",
    kind: "city",
    name: "Saratoga Springs",
    county: "Utah County",
    title: "Saratoga Springs business tax services",
    description: "Plan inventory purchases and estimated taxes for an online store shipping from Saratoga Springs.",
    heading: "Tax services for Saratoga Springs business owners",
    intro: "We help Saratoga Springs sellers work out how much cash is tied up in stock before placing another order.",
    localHeading: "Include the cost of getting goods to your door",
    localText: "For each shipment to your Saratoga Springs workspace, keep freight charges with the supplier bill. For each item sold, compare its share of the purchase and freight costs with what the customer paid after discounts and credits.",
    cities: [],
    nearby: ["utah-county", "eagle-mountain", "lehi"],
    faqs: [
      {
        question: "Can I combine sales from my own store and a marketplace?",
        answer: "Keep a separate payout report for each channel. Reconcile them individually before looking at total sales.",
      },
      {
        question: "How do I record products sent out as samples?",
        answer: "Keep a list of quantities, dates and purpose so you can explain the difference between orders and the stock remaining.",
      },
    ],
    industry: { label: "Online store accounting", path: "/industries/e-commerce" },
    resource: {
      label: "Saratoga Springs business resources",
      url: "https://www.saratogasprings-ut.gov/35/Business",
    },
  },
  {
    key: "eagle-mountain",
    locale: "en",
    slug: "tax-services-eagle-mountain",
    kind: "city",
    name: "Eagle Mountain",
    county: "Utah County",
    title: "Eagle Mountain business tax services",
    description: "Plan for equipment purchases and project costs with tax and bookkeeping support for Eagle Mountain trades.",
    heading: "Tax services for Eagle Mountain business owners",
    intro: "We help Eagle Mountain contractors compare buying and renting equipment against the work they have lined up.",
    localHeading: "Count the trips between job sites",
    localText: "For jobs in City Center and the Ranches, track delivery charges and days of use at each site. Compare rental quotes with financing, maintenance, storage and transport costs before buying.",
    cities: [],
    nearby: ["utah-county", "saratoga-springs", "lehi"],
    faqs: [
      {
        question: "What details do I need from a dealer quote?",
        answer: "Ask for the cash price, fees, financing terms and expected delivery date. Include any trade-in agreement.",
      },
      {
        question: "Does ordering equipment tell us when it was ready to use?",
        answer: "Keep delivery and setup records too. They help establish when the equipment was ready for work.",
      },
    ],
    industry: { label: "Construction accounting", path: "/industries/construction" },
    resource: {
      label: "Eagle Mountain business licensing",
      url: "https://eaglemountain.gov/eagle-mountain-economic-development/business-licensing/",
    },
  },
  {
    key: "salt-lake-city",
    locale: "en",
    slug: "tax-services-salt-lake-city",
    kind: "city",
    name: "Salt Lake City",
    county: "Salt Lake County",
    title: "Salt Lake City business tax services",
    description: "Separate catering, counter and event sales with tax planning for Salt Lake City food businesses.",
    heading: "Tax services for Salt Lake City business owners",
    intro: "We help Salt Lake City cafés and caterers track deposits, final invoices and expenses across different ways of selling.",
    localHeading: "Close out each catered event",
    localText: "For a downtown conference, match the initial deposit to the final invoice. Include delivery labor, rented equipment and last-minute changes to the guest count before comparing the event with a regular day at the café.",
    cities: [],
    nearby: ["salt-lake-county", "west-valley-city", "west-jordan"],
    faqs: [
      {
        question: "What if an organizer cancels after paying a deposit?",
        answer: "Keep the cancellation terms, correspondence and refund or credit record with the original invoice for review.",
      },
      {
        question: "Who handles city business licenses?",
        answer: "Salt Lake City’s business licensing team is the place to check requirements for your operation and location.",
      },
    ],
    industry: { label: "Restaurant accounting", path: "/industries/restaurants" },
    resource: {
      label: "Salt Lake City business licensing",
      url: "https://www.slc.gov/finance/business-licensing/",
    },
  },
  {
    key: "riverton",
    locale: "en",
    slug: "tax-services-riverton",
    kind: "city",
    name: "Riverton",
    county: "Salt Lake County",
    title: "Riverton business tax services",
    description: "Review prepaid maintenance plans and seasonal cash flow for a Riverton landscaping or home service business.",
    heading: "Tax services for Riverton business owners",
    intro: "We help Riverton business owners plan for slower months when customers pay for a whole season in advance.",
    localHeading: "Match recurring visits to each agreement",
    localText: "If a Riverton customer prepays for spring cleanup and summer mowing, note the visits included and track extras separately. A running schedule shows how much work remains after the payment clears.",
    cities: [],
    nearby: ["salt-lake-county", "herriman", "south-jordan"],
    faqs: [
      {
        question: "What if a customer adds a one-time project?",
        answer: "Create a separate estimate or work order and note whether the customer paid separately or used an existing credit.",
      },
      {
        question: "How much should I reserve for the off-season?",
        answer: "List monthly commitments, payroll and anticipated winter revenue. We can compare that gap with your estimated tax payments.",
      },
    ],
    resource: {
      label: "Riverton business licensing",
      url: "https://www.rivertonutah.gov/business/licensing/index.php",
    },
  },
  {
    key: "layton",
    locale: "en",
    slug: "tax-services-layton",
    kind: "city",
    name: "Layton",
    county: "Davis County",
    title: "Layton business tax services",
    description: "Review retail margins and year-end stock counts with bookkeeping and business tax preparation for Layton shops.",
    heading: "Tax services for Layton business owners",
    intro: "We help Layton retailers track the difference between what they bought, what sold and what is still on the shelf.",
    localHeading: "Reconcile returns after a busy season",
    localText: "For a shop near Layton Hills Mall, a holiday sale and its January return may appear on different reports. Keep the original receipt and note whether the item went back into inventory or was written off as damaged.",
    cities: [],
    nearby: ["davis-county", "salt-lake-county"],
    faqs: [
      {
        question: "How do I prepare for a physical stock count?",
        answer: "Choose a cutoff time, save the register report and note deliveries or pickups during the count. Keep damaged goods on a separate list.",
      },
      {
        question: "What if my online store still shows a returned item as sold?",
        answer: "Use the order number to trace the refund and stock adjustment in both systems before making another entry.",
      },
    ],
    industry: { label: "E-commerce bookkeeping", path: "/industries/e-commerce" },
    resource: {
      label: "Layton business licensing",
      url: "https://www.laytoncityutah.gov/LC/BusinessLicensing",
    },
  },
  {
    key: "west-valley-city",
    locale: "en",
    slug: "tax-services-west-valley-city",
    kind: "city",
    name: "West Valley City",
    county: "Salt Lake County",
    title: "West Valley City business tax services",
    description: "Review delivery costs, driver expenses and customer invoices with bookkeeping support for West Valley City businesses.",
    heading: "Tax services for West Valley City business owners",
    intro: "We help West Valley City delivery businesses see which routes cover fuel, labor and vehicle costs.",
    localHeading: "Find the cost of a second delivery",
    localText: "When a truck returns to your West Valley City warehouse with an undelivered order, record the extra miles and time for the second trip. Match both attempts to the same invoice to see the full cost.",
    cities: [],
    nearby: ["salt-lake-county", "west-jordan", "salt-lake-city"],
    faqs: [
      {
        question: "How do I track fuel when several drivers share a truck?",
        answer: "Use a vehicle ID on fuel receipts and trip logs. Note the driver and route for each shift.",
      },
      {
        question: "What about a customer who pays several invoices at once?",
        answer: "Request the invoice numbers covered by the payment and match them to the deposit. Keep any disputed charges visible.",
      },
    ],
    resource: {
      label: "West Valley City business licensing",
      url: "https://www.wvc-ut.gov/government/department_list/finance/business_licensing/index.php",
    },
  },
  {
    key: "west-valley-city",
    locale: "es",
    slug: "servicios-de-impuestos-west-valley-city",
    kind: "city",
    name: "West Valley City",
    county: "Condado de Salt Lake",
    title: "Impuestos para negocios en West Valley City",
    description: "Revisa el costo de cada ruta, los gastos de tus vehículos y los cobros de tu negocio de reparto en West Valley City.",
    heading: "Servicios de impuestos para negocios de West Valley City",
    intro: "Te ayudamos a calcular cuánto te queda de cada entrega después de pagar combustible, sueldos y gastos del vehículo.",
    localHeading: "¿Cuánto te cuesta un segundo intento de entrega?",
    localText: "Si un camión regresa al almacén de West Valley City sin entregar un pedido, anota las horas y las millas del segundo viaje. Vincula ambos intentos a la misma factura para conocer el costo total.",
    cities: [],
    nearby: ["salt-lake-county", "west-jordan", "salt-lake-city"],
    faqs: [
      {
        question: "¿Cómo registro el combustible si varios choferes usan el mismo camión?",
        answer: "Identifica el vehículo en cada recibo y anota quién lo condujo y qué ruta cubrió en cada turno.",
      },
      {
        question: "¿Qué hago si un cliente paga varias facturas juntas?",
        answer: "Pídele la lista de facturas que cubre el pago y compárala con el depósito. Anota cualquier saldo pendiente.",
      },
    ],
    resource: {
      label: "Licencias comerciales de West Valley City (en inglés)",
      url: "https://www.wvc-ut.gov/government/department_list/finance/business_licensing/index.php",
    },
  },
  {
    key: "west-jordan",
    locale: "es",
    slug: "servicios-de-impuestos-west-jordan",
    kind: "city",
    name: "West Jordan",
    county: "Condado de Salt Lake",
    title: "Impuestos para negocios en West Jordan",
    description: "Organiza tus facturas, repuestos y gastos de transporte para preparar los impuestos de tu negocio de reparaciones en West Jordan.",
    heading: "Servicios de impuestos para negocios de West Jordan",
    intro: "Te ayudamos a calcular cuánto gastas en piezas, mano de obra y traslados para cada reparación en West Jordan.",
    localHeading: "Lleva el control de los repuestos",
    localText: "Si un técnico sale del taller en West Jordan con piezas para tres visitas, anota cuáles usó en cada trabajo y cuáles devolvió al almacén. Así podrás comparar el costo real con lo que le cobraste al cliente.",
    cities: [],
    nearby: ["salt-lake-county", "west-valley-city", "salt-lake-city"],
    faqs: [
      {
        question: "¿Cómo registro una segunda visita cubierta por la garantía?",
        answer: "Vincula la visita con la orden original y anota las horas y los materiales adicionales aunque no vuelvas a cobrar.",
      },
      {
        question: "¿Y si compré piezas con mi tarjeta personal?",
        answer: "Guarda el recibo y anota para qué trabajo compraste las piezas y si te reembolsaron el gasto. Así evitas registrar dos veces la misma compra.",
      },
    ],
    industry: { label: "Contabilidad para contratistas", path: "/industries/construction" },
    resource: {
      label: "Licencias comerciales de West Jordan (en inglés)",
      url: "https://www.westjordan.utah.gov/business-licensing/",
    },
  },
  {
    key: "salt-lake-city",
    locale: "es",
    slug: "servicios-de-impuestos-salt-lake-city",
    kind: "city",
    name: "Salt Lake City",
    county: "Condado de Salt Lake",
    title: "Impuestos para negocios en Salt Lake City",
    description: "Organiza anticipos, ventas y gastos de eventos para preparar los impuestos de tu cafetería o negocio de comidas en Salt Lake City.",
    heading: "Servicios de impuestos para negocios de Salt Lake City",
    intro: "Te ayudamos a separar las ventas del local de los ingresos por banquetes y pedidos para eventos en Salt Lake City.",
    localHeading: "Revisa las cuentas después de cada evento",
    localText: "Si preparas comida para una conferencia en el centro de Salt Lake City, resta el anticipo del total de la factura para saber cuánto falta por cobrar. Para calcular tu ganancia, incluye en tus costos el transporte, el alquiler de equipo y las porciones adicionales.",
    cities: [],
    nearby: ["salt-lake-county", "west-valley-city", "west-jordan"],
    faqs: [
      {
        question: "¿Qué hago si cancelan un evento después de pagar el anticipo?",
        answer: "Guarda el acuerdo, el aviso de cancelación y el comprobante de cualquier devolución o crédito junto con la factura original.",
      },
      {
        question: "¿Dónde consulto los requisitos de licencia?",
        answer: "Consulta con la oficina de licencias comerciales de Salt Lake City. Ten a mano la dirección y una descripción de tu actividad.",
      },
    ],
    industry: { label: "Contabilidad para restaurantes", path: "/industries/restaurants" },
    resource: {
      label: "Licencias comerciales de Salt Lake City (en inglés)",
      url: "https://www.slc.gov/finance/business-licensing/",
    },
  },
  {
    key: "highland-alpine",
    locale: "en",
    slug: "tax-services-highland-alpine",
    kind: "combined",
    name: "Highland and Alpine",
    county: "Utah County",
    title: "Highland and Alpine business tax services",
    description: "Plan remodeling costs, subcontractor bills and progress payments for projects in Highland and Alpine, Utah.",
    heading: "Tax services for Highland and Alpine business owners",
    intro: "We help remodelers working in Highland and Alpine compare each estimate with the bills and payments that follow.",
    localHeading: "Keep changes tied to the right project",
    localText: "If a Highland kitchen and an Alpine addition share a cabinet supplier, separate the orders by address. Tie each upgrade to the homeowner’s approval before comparing supplier bills with progress payments.",
    cities: [],
    nearby: ["utah-county", "lehi"],
    faqs: [
      {
        question: "Should I combine permit paperwork for both cities?",
        answer: "Keep each job’s documents under its own address. Check requirements directly with Highland or Alpine for that project.",
      },
      {
        question: "How do I track upgrades approved after signing?",
        answer: "Keep an itemized change order with the original estimate and note the amount billed, the amount paid and any balance.",
      },
    ],
    industry: { label: "Construction tax planning", path: "/industries/construction" },
  },
  {
    key: "provo",
    locale: "en",
    slug: "tax-services-provo",
    kind: "city",
    name: "Provo",
    county: "Utah County",
    title: "Provo business tax services",
    description: "Prepare rental property records for tax season in Provo. Review turnover expenses, deposits and payments by unit.",
    heading: "Tax services for Provo business owners",
    intro: "We help Provo rental owners organize records when leases change and repairs overlap with move-ins.",
    localHeading: "Separate turnover work from new lease payments",
    localText: "For a rental near campus, the prior tenant’s final payment and the next tenant’s deposit may arrive in the same week. Label each payment by unit, lease and purpose. Keep cleaning and repair invoices with the move-out record.",
    cities: [],
    nearby: ["utah-county", "lehi", "highland-alpine"],
    faqs: [
      {
        question: "What should I save when a tenant moves out?",
        answer: "Keep the lease, move-out statement, deposit accounting and receipts for work completed. Note any amounts still disputed.",
      },
      {
        question: "What if one contractor works on several units?",
        answer: "Request a breakdown by unit or building. Keep shared work separate so you can explain how each cost was assigned.",
      },
    ],
    industry: { label: "Real estate accounting", path: "/industries/real-estate" },
  },
  {
    key: "salt-lake-county",
    locale: "es",
    slug: "servicios-de-impuestos-salt-lake-county",
    kind: "county",
    name: "Condado de Salt Lake",
    county: "Condado de Salt Lake",
    title: "Impuestos para negocios en el condado de Salt Lake",
    description: "Prepara los impuestos de tu negocio en el condado de Salt Lake. Organiza cobros y gastos por obra con Union National Tax.",
    heading: "Servicios de impuestos para negocios del condado de Salt Lake",
    intro: "¿Tu equipo trabaja en varias ciudades del valle? Te ayudamos a calcular cuánto ganas en cada obra y cuánto reservar para los impuestos.",
    localHeading: "Un equipo y varias obras",
    localText: "Si compras materiales para una remodelación en Sandy y una obra en West Jordan, separa los gastos por dirección. Compara el total de cada obra con el presupuesto antes de preparar la próxima cotización.",
    cities: ["Salt Lake City", "South Jordan", "West Jordan", "Sandy", "Draper", "Herriman", "Riverton", "West Valley City"],
    nearby: ["west-jordan", "west-valley-city", "salt-lake-city"],
    faqs: [
      {
        question: "¿Necesito llevar una contabilidad distinta para cada ciudad?",
        answer: "Empieza por agrupar los trabajos de cada negocio por dirección. Si las obras pertenecen a empresas distintas, revisemos cómo separar sus registros.",
      },
      {
        question: "¿Dónde consulto los permisos para una obra?",
        answer: "Consulta la guía del condado con la dirección de la obra a mano. Si la obra está dentro de los límites de una ciudad, confirma los requisitos con el municipio.",
      },
    ],
    industry: { label: "Contabilidad para la construcción", path: "/industries/construction" },
    resource: {
      label: "Licencias y permisos del condado de Salt Lake (en inglés)",
      url: "https://www.saltlakecounty.gov/business-licenses-permitting/",
    },
  },
  {
    key: "davis-county",
    locale: "es",
    slug: "servicios-de-impuestos-davis-county",
    kind: "county",
    name: "Condado de Davis",
    county: "Condado de Davis",
    title: "Impuestos para negocios en el condado de Davis",
    description: "Compara las ventas en tienda y en línea con servicios de contabilidad y planificación fiscal para comercios independientes del condado de Davis.",
    heading: "Servicios de impuestos para negocios del condado de Davis",
    intro: "Si vendes en persona y en línea, el depósito bancario rara vez coincide con el total de tus ventas. Te ayudamos a identificar las ventas, comisiones y devoluciones que explican cada depósito.",
    localHeading: "Compara las ventas en tienda con los pedidos en línea",
    localText: "Una tienda de Layton puede vender un artículo en línea para recogerlo en el local y luego aceptar la devolución en el mostrador. Anota el número del pedido original en ambos registros para que el reembolso aparezca en el informe de ventas correcto.",
    cities: [
      "Layton"
    ],
    nearby: [
      "salt-lake-county",
      "layton"
    ],
    faqs: [
      {
        question: "¿Cómo evito contar dos veces los pedidos que se recogen en la tienda?",
        answer: "Compara los números de los pedidos en línea con los recibos de la caja. Marca los pagos que aparecen en ambos sistemas antes de combinar los informes."
      },
      {
        question: "¿Qué hago si guardo mercancía en otra dirección del condado de Davis?",
        answer: "Lleva un inventario por ubicación y anota cada traslado de mercancía entre locales. Así podrás distinguir una venta de un traslado."
      }
    ],
    industry: {
      label: "Contabilidad para comercio electrónico",
      path: "/industries/e-commerce"
    }
  },
  {
    key: "draper",
    locale: "es",
    slug: "servicios-de-impuestos-draper",
    kind: "city",
    name: "Draper",
    county: "Condado de Salt Lake",
    title: "Impuestos para negocios en Draper",
    description: "Organiza las direcciones de tus locales y obras, junto con los registros que necesitas para la preparación de impuestos en los dos condados de Draper.",
    heading: "Servicios de impuestos para negocios de Draper",
    intro: "Draper se extiende por los condados de Salt Lake y Utah. Te ayudamos a identificar en qué condado se hizo cada trabajo, aunque todas las direcciones indiquen la misma ciudad.",
    localHeading: "Empieza por la dirección exacta",
    localText: "Si eres contratista en Draper, puedes tener la oficina en un condado y la obra en el otro. Guarda juntos la dirección de la obra, la dirección de facturación y los documentos de los permisos. Marca las facturas cuyos datos no coincidan con esos registros.",
    cities: [],
    nearby: [
      "salt-lake-county",
      "utah-county",
      "sandy",
      "lehi"
    ],
    faqs: [
      {
        question: "¿Qué dirección debo llevar a la consulta sobre mis impuestos?",
        answer: "Trae el contrato y las direcciones de la oficina, de la obra y del lugar de entrega. La dirección que corresponde usar depende de la operación que revisemos."
      },
      {
        question: "¿Basta con que la dirección postal diga Draper para saber el condado?",
        answer: "El nombre de la ciudad por sí solo no basta. Consulta con la oficina municipal o del condado correspondiente para confirmar a qué condado pertenece la propiedad."
      }
    ],
    industry: {
      label: "Planificación fiscal para contratistas",
      path: "/industries/construction"
    },
    resource: {
      label: "Licencias comerciales de Draper (en inglés)",
      url: "https://www.draperutah.gov/business-development/business-licenses/"
    }
  },
  {
    key: "eagle-mountain",
    locale: "es",
    slug: "servicios-de-impuestos-eagle-mountain",
    kind: "city",
    name: "Eagle Mountain",
    county: "Condado de Utah",
    title: "Impuestos para negocios en Eagle Mountain",
    description: "Planifica la compra de equipo y calcula los costos de cada obra con servicios de contabilidad e impuestos para contratistas de Eagle Mountain.",
    heading: "Servicios de impuestos para negocios de Eagle Mountain",
    intro: "Si eres contratista en Eagle Mountain, te ayudamos a comparar cuánto te costaría comprar o alquilar equipo para los trabajos que ya tienes programados.",
    localHeading: "Cuenta los traslados entre obras",
    localText: "Si tienes obras en City Center y The Ranches, anota los cargos de entrega y los días de uso del equipo en cada obra. Antes de comprar, compara las cotizaciones de alquiler con los costos de financiamiento, mantenimiento, almacenamiento y transporte.",
    cities: [],
    nearby: [
      "utah-county",
      "saratoga-springs",
      "lehi"
    ],
    faqs: [
      {
        question: "¿Qué datos debe incluir la cotización del proveedor?",
        answer: "Pide el precio de contado, los cargos adicionales, las condiciones de financiamiento y la fecha prevista de entrega. Si vas a entregar equipo usado como parte del pago, incluye también ese acuerdo."
      },
      {
        question: "¿La fecha del pedido indica cuándo estuvo listo el equipo para usarse?",
        answer: "No necesariamente. Guarda también los comprobantes de entrega e instalación. Te ayudan a determinar cuándo estuvo listo el equipo para trabajar."
      }
    ],
    industry: {
      label: "Contabilidad para la construcción",
      path: "/industries/construction"
    },
    resource: {
      label: "Licencias comerciales de Eagle Mountain (en inglés)",
      url: "https://eaglemountain.gov/eagle-mountain-economic-development/business-licensing/"
    }
  },
  {
    key: "herriman",
    locale: "es",
    slug: "servicios-de-impuestos-herriman",
    kind: "city",
    name: "Herriman",
    county: "Condado de Salt Lake",
    title: "Impuestos para negocios en Herriman",
    description: "Planifica tus impuestos y calcula cuánto efectivo necesitas para trasladar tu negocio de casa a tu primer local comercial en Herriman.",
    heading: "Servicios de impuestos para negocios de Herriman",
    intro: "¿Trabajas desde casa y piensas alquilar un local en Herriman? Te ayudamos a estimar cómo cambiarán tus gastos mensuales y a incorporar la mudanza en tu planificación fiscal.",
    localHeading: "Calcula el costo de la mudanza antes de firmar",
    localText: "Compara lo que gastas hoy en tu espacio de trabajo con la renta, los servicios públicos y el seguro del nuevo local. Anota por separado el depósito de garantía, las instalaciones fijas y las obras de adaptación para saber cuánto efectivo necesitas antes de abrir.",
    cities: [],
    nearby: [
      "salt-lake-county",
      "riverton",
      "south-jordan"
    ],
    faqs: [
      {
        question: "¿Qué hago si uso los dos espacios durante la mudanza?",
        answer: "Anota cuándo empezaste y dejaste de usar cada espacio, guarda las facturas y describe qué actividades realizaste en cada lugar. Podemos revisar contigo el período en que usaste ambos."
      },
      {
        question: "¿Dónde puedo averiguar si tengo que actualizar mi licencia?",
        answer: "Antes de comprometerte a alquilar el local, consulta con la ciudad de Herriman. Indica la dirección del local y el tipo de trabajo que harás allí."
      }
    ],
    resource: {
      label: "Licencias comerciales de Herriman (en inglés)",
      url: "https://www.herriman.gov/licenses"
    }
  },
  {
    key: "highland-alpine",
    locale: "es",
    slug: "servicios-de-impuestos-highland-alpine",
    kind: "combined",
    name: "Highland y Alpine",
    county: "Condado de Utah",
    title: "Impuestos para negocios en Highland y Alpine",
    description: "Organiza los costos de remodelación, las facturas de subcontratistas y los pagos por avance de obra en Highland y Alpine, Utah.",
    heading: "Servicios de impuestos para negocios de Highland y Alpine",
    intro: "Si haces remodelaciones en Highland y Alpine, te ayudamos a comparar el presupuesto inicial de cada obra con las facturas y los pagos que recibes después.",
    localHeading: "Registra los cambios en la obra que corresponda",
    localText: "Si compras los gabinetes para una cocina en Highland y una ampliación en Alpine al mismo proveedor, separa los pedidos por dirección. Guarda la aprobación del propietario para cada mejora antes de comparar las facturas del proveedor con los pagos por avance de obra.",
    cities: [],
    nearby: [
      "utah-county",
      "lehi"
    ],
    faqs: [
      {
        question: "¿Debo guardar juntos los documentos de los permisos de ambas ciudades?",
        answer: "Organiza los documentos de cada obra por dirección. Consulta los requisitos del proyecto directamente con la ciudad de Highland o la de Alpine, según corresponda."
      },
      {
        question: "¿Cómo registro las mejoras que el propietario aprueba después de firmar?",
        answer: "Guarda una orden de cambio con el detalle de cada mejora junto al presupuesto original. Anota cuánto facturaste, cuánto te pagaron y qué saldo queda pendiente."
      }
    ],
    industry: {
      label: "Planificación fiscal para la construcción",
      path: "/industries/construction"
    }
  },
  {
    key: "layton",
    locale: "es",
    slug: "servicios-de-impuestos-layton",
    kind: "city",
    name: "Layton",
    county: "Condado de Davis",
    title: "Impuestos para negocios en Layton",
    description: "Revisa los márgenes de ganancia y el inventario de fin de año de tu tienda en Layton. Te ayudamos con la contabilidad y la preparación de impuestos.",
    heading: "Servicios de impuestos para negocios de Layton",
    intro: "Te ayudamos a comparar lo que compraste para tu tienda en Layton con lo que vendiste y lo que aún tienes en los estantes.",
    localHeading: "Revisa las devoluciones después de la temporada alta",
    localText: "Si tienes una tienda cerca de Layton Hills Mall, una venta navideña y su devolución en enero pueden aparecer en informes distintos. Guarda el recibo original y anota si el artículo volvió al inventario o si lo diste de baja por daños.",
    cities: [],
    nearby: [
      "davis-county",
      "salt-lake-county"
    ],
    faqs: [
      {
        question: "¿Cómo me preparo para el conteo físico del inventario?",
        answer: "Fija una hora de corte, guarda el informe de la caja registradora y anota las entregas y los retiros de mercancía durante el conteo. Lleva una lista aparte de los artículos dañados."
      },
      {
        question: "¿Qué hago si un artículo devuelto sigue apareciendo como vendido en mi tienda en línea?",
        answer: "Usa el número de pedido para localizar el reembolso y el ajuste de inventario en ambos sistemas antes de registrar otro movimiento."
      }
    ],
    industry: {
      label: "Contabilidad para el comercio electrónico",
      path: "/industries/e-commerce"
    },
    resource: {
      label: "Licencias comerciales de Layton (en inglés)",
      url: "https://www.laytoncityutah.gov/LC/BusinessLicensing"
    }
  },
  {
    key: "lehi",
    locale: "es",
    slug: "servicios-de-impuestos-lehi",
    kind: "city",
    name: "Lehi",
    county: "Condado de Utah",
    title: "Impuestos para negocios en Lehi",
    description: "Revisa los ingresos por suscripciones, los contratos anuales y los pagos de impuestos estimados de tu empresa de software o consultoría en Lehi.",
    heading: "Servicios de impuestos para negocios de Lehi",
    intro: "Si fundaste una empresa en Lehi y tus clientes pagan por adelantado un año de servicio, te ayudamos con la planificación fiscal.",
    localHeading: "Prepara un presupuesto para los meses posteriores a la renovación",
    localText: "Una empresa de software cerca de Thanksgiving Point puede cobrar una suma importante por una renovación en enero y pagar al equipo de soporte durante todo el año. Revisa las fechas del contrato, las condiciones de reembolso y la nómina mensual para saber cuánto dinero tienes para contratar personal.",
    cities: [],
    nearby: [
      "utah-county",
      "saratoga-springs",
      "highland-alpine"
    ],
    faqs: [
      {
        question: "¿Qué hago si un cliente cambia de plan a mitad de año?",
        answer: "Guarda el contrato original, la modificación y cualquier nota de crédito en el mismo expediente. Así podrás identificar el motivo del cambio en la facturación."
      },
      {
        question: "¿Llevo el informe de suscripciones o el estado de cuenta bancario?",
        answer: "Conviene llevar ambos. El informe detalla las renovaciones y cancelaciones. El estado de cuenta muestra cuándo se hicieron efectivos los pagos."
      }
    ],
    resource: {
      label: "Licencias comerciales de Lehi (en inglés)",
      url: "https://www.lehi-ut.gov/business-development/business-licensing/"
    }
  },
  {
    key: "provo",
    locale: "es",
    slug: "servicios-de-impuestos-provo",
    kind: "city",
    name: "Provo",
    county: "Condado de Utah",
    title: "Impuestos para negocios en Provo",
    description: "Prepara los impuestos de tus propiedades de alquiler en Provo. Organiza los depósitos, los cobros y los gastos por cambio de inquilino en cada unidad.",
    heading: "Servicios de impuestos para negocios de Provo",
    intro: "Si alquilas propiedades en Provo, te ayudamos a organizar tus registros cuando cambian los contratos y las reparaciones coinciden con las mudanzas.",
    localHeading: "Separa los gastos del cambio de inquilino de los pagos del nuevo contrato",
    localText: "Si alquilas una vivienda cerca del campus, puedes recibir el último pago del inquilino anterior y el depósito del nuevo en la misma semana. Anota a qué unidad y contrato corresponde cada pago y por qué lo recibiste. Guarda las facturas de limpieza y reparación con los documentos de salida del inquilino anterior.",
    cities: [],
    nearby: [
      "utah-county",
      "lehi",
      "highland-alpine"
    ],
    faqs: [
      {
        question: "¿Qué documentos debo guardar cuando se muda un inquilino?",
        answer: "Conserva el contrato de alquiler, el estado de cuenta de salida, el desglose del depósito y los recibos de los trabajos realizados. Anota los montos que sigan en disputa."
      },
      {
        question: "¿Qué hago si un contratista trabaja en varias unidades?",
        answer: "Pídele un desglose por unidad o edificio. Registra por separado los trabajos que benefician a varias unidades para poder explicar cómo repartiste cada costo."
      }
    ],
    industry: {
      label: "Contabilidad para bienes raíces",
      path: "/industries/real-estate"
    }
  },
  {
    key: "riverton",
    locale: "es",
    slug: "servicios-de-impuestos-riverton",
    kind: "city",
    name: "Riverton",
    county: "Condado de Salt Lake",
    title: "Impuestos para negocios en Riverton",
    description: "¿Ofreces jardinería o servicios para el hogar en Riverton? Revisa los contratos prepagados y planifica el flujo de efectivo para la temporada baja.",
    heading: "Servicios de impuestos para negocios de Riverton",
    intro: "Si tus clientes de Riverton pagan por adelantado toda la temporada, te ayudamos a planificar los gastos de los meses con menos trabajo.",
    localHeading: "Lleva la cuenta de las visitas que incluye cada contrato",
    localText: "Si un cliente de Riverton paga por adelantado la limpieza de primavera y el corte de césped del verano, anota las visitas que incluye el contrato y registra los trabajos adicionales por separado. Mantén el calendario al día para saber cuántas visitas te quedan por hacer una vez que recibas el pago.",
    cities: [],
    nearby: [
      "salt-lake-county",
      "herriman",
      "south-jordan"
    ],
    faqs: [
      {
        question: "¿Qué hago si un cliente agrega un trabajo por única vez?",
        answer: "Prepara un presupuesto o una orden de trabajo por separado. Anota si el cliente pagó aparte o usó un saldo a favor."
      },
      {
        question: "¿Cuánto dinero debo reservar para la temporada baja?",
        answer: "Haz una lista de tus pagos mensuales, la nómina y los ingresos que esperas recibir en invierno. Podemos comparar lo que te falte para cubrir los gastos con tus pagos de impuestos estimados."
      }
    ],
    resource: {
      label: "Licencias comerciales de Riverton (en inglés)",
      url: "https://www.rivertonutah.gov/business/licensing/index.php"
    }
  },
  {
    key: "sandy",
    locale: "es",
    slug: "servicios-de-impuestos-sandy",
    kind: "city",
    name: "Sandy",
    county: "Condado de Salt Lake",
    title: "Impuestos para negocios en Sandy",
    description: "Prepara tu restaurante para los fines de semana con eventos en Sandy. Te ayudamos con la contabilidad, la conciliación de depósitos y la planificación fiscal.",
    heading: "Servicios de impuestos para negocios de Sandy",
    intro: "Te ayudamos a calcular cuánto ganó tu restaurante en Sandy durante un fin de semana de mucha actividad después de pagar los gastos de personal, alimentos y entregas.",
    localHeading: "¿Cuánto ganas cuando se llena el restaurante?",
    localText: "Si hay un evento cerca del estadio, compara las ventas en el restaurante y los pedidos a domicilio de esa noche con los de un turno normal. Para saber si valió la pena ampliar el horario, compara las ventas después de los descuentos con los gastos adicionales de personal y alimentos.",
    cities: [],
    nearby: [
      "salt-lake-county",
      "draper",
      "south-jordan"
    ],
    faqs: [
      {
        question: "¿Por qué la plataforma de entregas me depositó menos de lo que indica el informe de pedidos?",
        answer: "Revisa el desglose del depósito, las comisiones y los créditos a favor de los clientes. Compara las fechas de corte para identificar qué pedidos se incluyeron en el siguiente pago."
      },
      {
        question: "¿Cómo puedo comparar las noches con eventos en condiciones similares?",
        answer: "Siempre que puedas, elige el mismo día de la semana y el mismo horario de servicio. Anota las promociones y cualquier cambio en la cantidad de personal para tenerlos en cuenta al comparar las ventas."
      }
    ],
    industry: {
      label: "Contabilidad para restaurantes",
      path: "/industries/restaurants"
    }
  },
  {
    key: "saratoga-springs",
    locale: "es",
    slug: "servicios-de-impuestos-saratoga-springs",
    kind: "city",
    name: "Saratoga Springs",
    county: "Condado de Utah",
    title: "Impuestos para negocios en Saratoga Springs",
    description: "Si tu tienda en línea hace envíos desde Saratoga Springs, planifica las compras de inventario y los pagos de impuestos estimados.",
    heading: "Servicios de impuestos para negocios de Saratoga Springs",
    intro: "Antes de hacer otro pedido, te ayudamos a calcular cuánto dinero tienes invertido en el inventario de tu negocio en Saratoga Springs.",
    localHeading: "Incluye el costo de recibir la mercancía",
    localText: "Por cada envío que recibas en tu lugar de trabajo en Saratoga Springs, guarda el comprobante del flete junto con la factura del proveedor. Para cada artículo vendido, suma el costo de compra y la parte del flete que le corresponde. Compara ese total con lo que pagó el cliente después de aplicar los descuentos y créditos.",
    cities: [],
    nearby: [
      "utah-county",
      "eagle-mountain",
      "lehi"
    ],
    faqs: [
      {
        question: "¿Puedo sumar las ventas de mi propia tienda y las de una plataforma de comercio electrónico?",
        answer: "Guarda un informe de pagos por cada canal de venta. Compara cada informe con los depósitos correspondientes antes de sumar las ventas."
      },
      {
        question: "¿Cómo registro los productos que envío como muestras?",
        answer: "Anota cuántas unidades enviaste, en qué fechas y con qué propósito. Así podrás explicar la diferencia entre los pedidos y las existencias que te quedan."
      }
    ],
    industry: {
      label: "Contabilidad para tiendas en línea",
      path: "/industries/e-commerce"
    },
    resource: {
      label: "Recursos para negocios de Saratoga Springs (en inglés)",
      url: "https://www.saratogasprings-ut.gov/35/Business"
    }
  },
  {
    key: "south-jordan",
    locale: "es",
    slug: "servicios-de-impuestos-south-jordan",
    kind: "city",
    name: "South Jordan",
    county: "Condado de Salt Lake",
    title: "Impuestos para negocios en South Jordan",
    description: "Antes de presentar tu declaración, revisa los ingresos por alquiler, las reparaciones y los gastos de cada una de tus propiedades en South Jordan.",
    heading: "Servicios de impuestos para negocios de South Jordan",
    intro: "Te ayudamos a calcular cuánto ganas con cada propiedad que alquilas en South Jordan y a organizar tus documentos para la preparación de impuestos.",
    localHeading: "Lleva un registro por separado para cada propiedad",
    localText: "Si alquilas una vivienda en Daybreak, guarda los estados de cuenta de la asociación de propietarios junto con los recibos de alquiler, los informes de administración y las facturas de las obras. Anota qué hizo cada contratista para que podamos revisar cómo declarar esos gastos al preparar tus impuestos.",
    cities: [],
    nearby: [
      "salt-lake-county",
      "west-jordan",
      "riverton"
    ],
    faqs: [
      {
        question: "El administrador me envía un solo depósito por varias propiedades. ¿Por dónde empiezo?",
        answer: "Pídele un estado de cuenta por cada propiedad. Comprueba que la suma de los alquileres, descontando los honorarios de administración y los gastos de reparación, coincida con el depósito."
      },
      {
        question: "¿Cómo documento una remodelación?",
        answer: "Guarda la descripción de los trabajos y las facturas detalladas. Anota las fechas en que la vivienda estuvo disponible para alquilar. Así podremos revisar el proyecto en su conjunto."
      }
    ],
    industry: {
      label: "Planificación fiscal para bienes raíces",
      path: "/industries/real-estate"
    },
    resource: {
      label: "Licencias comerciales de South Jordan (en inglés)",
      url: "https://www.sjc.utah.gov/280/Business-Licenses"
    }
  },
  {
    key: "utah-county",
    locale: "es",
    slug: "servicios-de-impuestos-utah-county",
    kind: "county",
    name: "Condado de Utah",
    county: "Condado de Utah",
    title: "Impuestos para negocios en el condado de Utah",
    description: "Planifica los impuestos de tu negocio en el condado de Utah. Desde Orem te ayudamos a organizar anticipos, pagos a contratistas y facturas pendientes.",
    heading: "Servicios de impuestos para negocios del condado de Utah",
    intro: "Aunque tengas mucho trabajo, si tus clientes se atrasan en los pagos, quizá te falte dinero para los impuestos. Te ayudamos a comparar las ganancias de tu negocio con el efectivo que tienes disponible.",
    localHeading: "Del anticipo al último pago",
    localText: "Un cliente de Lehi te da un anticipo mientras aún esperas el pago de una obra en Provo. Anota el precio acordado, los cobros, las facturas de proveedores y el trabajo pendiente de cada obra. Así sabrás qué proyectos necesitarán fondos antes de que llegue el próximo pago.",
    cities: [
      "Orem",
      "Lehi",
      "Saratoga Springs",
      "Eagle Mountain",
      "Highland",
      "Alpine",
      "Provo",
      "Draper"
    ],
    nearby: [
      "salt-lake-county",
      "lehi",
      "provo"
    ],
    faqs: [
      {
        question: "¿Incluyo las obras sin terminar en la llamada de planificación fiscal?",
        answer: "Sí. Prepara una lista de las obras en curso, los anticipos y las fechas previstas de entrega. Así podremos tener en cuenta los gastos y los cobros que correspondan a períodos distintos."
      },
      {
        question: "¿Podemos reunirnos en persona en el condado de Utah?",
        answer: "Nuestra oficina está en Orem. Si prefieres una cita en la oficina, avísanos al programar la llamada para que podamos confirmar la disponibilidad."
      }
    ],
    industry: {
      label: "Cálculo de costos por obra de construcción",
      path: "/industries/construction"
    }
  },
];
