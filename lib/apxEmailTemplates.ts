export type AdminEmailTemplate = {
  name: string
  subject: string
  body: string
}

const shell = (title: string, intro: string, content: string, ctaLabel: string, ctaPath: string) => `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#0a0a14;color:#ffffff;padding:40px;border-radius:12px;line-height:1.6;">
  <div style="text-align:center;margin-bottom:30px;"><div style="color:#c9a84c;font-size:28px;font-weight:700;letter-spacing:1px;">APX<span style="color:#ffffff;">Fund</span></div><div style="color:#8f8b9d;font-size:11px;letter-spacing:2px;text-transform:uppercase;margin-top:6px;">APX token community</div></div>
  <h2 style="color:#c9a84c;margin:0 0 14px;">${title}</h2>
  <p style="color:#e5e3ea;">${intro}</p>
  ${content}
  <div style="text-align:center;margin:30px 0;"><a href="https://apxfund.xyz${ctaPath}" style="background:linear-gradient(135deg,#c9a84c,#e8cc7a);color:#0a0a14;text-decoration:none;padding:14px 28px;border-radius:8px;font-weight:bold;display:inline-block;">${ctaLabel}</a></div>
  <p style="color:#9b97a8;font-size:12px;">Digital assets can be volatile and may lose value. APX utility and development plans are subject to change. Please review the available information and make decisions based on your own circumstances.</p>
  <p style="color:#666;font-size:12px;margin-bottom:0;">APXFund | support@apxfund.xyz</p>
</div>`

const card = (heading: string, text: string) => `<div style="background:#141421;border:1px solid #3a3448;border-radius:10px;padding:18px;margin:20px 0;"><div style="color:#c9a84c;font-weight:bold;margin-bottom:6px;">${heading}</div><div style="color:#d4d1dc;font-size:14px;">${text}</div></div>`

export const APX_TOKEN_TEMPLATES: AdminEmailTemplate[] = [
  {
    name: 'APX — Start Building a Position',
    subject: 'Explore APX: Start Building Your Position with Purpose',
    body: shell('A considered way to explore APX', 'APX is designed to be more than a token balance. It is part of an evolving platform vision focused on participation, utility, and a growing user community.', card('Why look at APX now?', 'Starting with an amount that fits your own budget can help you become familiar with the token, its platform context, and the direction of future development. There is no need to rush—understanding the project comes first.'), 'Explore APX', '/token'),
  },
  {
    name: 'APX — Long-Term Holder Mindset',
    subject: 'Hold with Perspective: Follow the APX Journey',
    body: shell('Think beyond the next price movement', 'Investors who believe in a project’s direction often take time to learn, follow development, and hold with a clear personal plan rather than reacting to every short-term change.', card('A longer-term perspective', 'APX utility, platform features, and community activity are being developed over time. Holding APX can keep you connected to that journey, but outcomes are not guaranteed and every holder should assess their own risk tolerance.'), 'Review the APX Roadmap', '/litepaper'),
  },
  {
    name: 'APX — Future Utility Vision',
    subject: 'Where APX Can Go Next: Utility Under Development',
    body: shell('APX is built with future utility in mind', 'The next chapter of APX is focused on expanding how the token can fit into the broader APXFund experience and future platform capabilities.', card('Utility is a journey', 'Planned and developing initiatives may create more ways for users to engage with APX over time. Development takes testing, feedback, and responsible delivery; future features should be evaluated as they become available rather than assumed in advance.'), 'See the Token Overview', '/tokenomics'),
  },
  {
    name: 'APX — Community Growth',
    subject: 'The APX Community Is Growing—Be Part of the Conversation',
    body: shell('A token is strengthened by an active community', 'APX is supported by people who learn, share ideas, ask thoughtful questions, and contribute to a constructive community around the project.', card('Your participation matters', 'Follow project updates, understand the token’s purpose, share feedback responsibly, and invite others to research APX for themselves. Strong communities are built through informed participation—not pressure.'), 'Visit Your Dashboard', '/dashboard'),
  },
  {
    name: 'APX — Learn Before You Buy',
    subject: 'Before You Buy APX: Start with the Fundamentals',
    body: shell('Make an informed APX decision', 'If you are considering buying APX, begin by understanding the token’s purpose, current platform role, roadmap, and the risks that apply to digital assets.', card('A simple research checklist', 'Review the token information, read the litepaper, understand how to access and store digital assets securely, and only commit an amount you can afford to have exposed to market risk.'), 'Read the Litepaper', '/litepaper'),
  },
  {
    name: 'APX — Utility and Participation',
    subject: 'Buy APX for More Than a Balance: Follow Its Utility',
    body: shell('Own APX. Understand its role. Stay involved.', 'APX ownership can be a way to follow the development of a digital-asset project while remaining connected to the platform and its community.', card('From ownership to participation', 'As platform capabilities evolve, APX may have a growing role in the user experience. Keep track of official announcements and available features so your decisions are based on what is actually delivered.'), 'Explore Token Utility', '/token'),
  },
  {
    name: 'APX — Roadmap Update',
    subject: 'Follow the APX Roadmap and the Work Ahead',
    body: shell('The APX story is still being built', 'Every credible token project needs a clear direction and consistent execution. APX development continues with a focus on improving the platform experience and exploring useful token applications.', card('Stay close to the progress', 'Roadmaps can change as technology, compliance, and user needs evolve. Follow official updates, review milestones as they are delivered, and keep your expectations grounded in verified information.'), 'View Project Information', '/tokenomics'),
  },
  {
    name: 'APX — Responsible Accumulation',
    subject: 'Build Your APX Position at Your Own Pace',
    body: shell('Consistency can matter more than urgency', 'Some investors prefer to build exposure gradually instead of making one large decision. A measured approach can give you time to learn about APX and reassess as the project develops.', card('Your plan should be personal', 'Set your own budget, consider your time horizon, and avoid decisions based on pressure or promises. APX is a digital asset, and its future value and utility are not guaranteed.'), 'Open APX Information', '/token'),
  },
  {
    name: 'APX — Invite Informed Supporters',
    subject: 'Know Someone Interested in Digital Assets? Introduce Them to APX',
    body: shell('Grow the community through informed conversations', 'If someone in your network is interested in digital assets and emerging platform projects, APX may be worth introducing as a project to research—not a result to promise.', card('Share the facts, not guarantees', 'Point people to the official token information, explain what is available today, and encourage them to review the risks and make an independent decision. Healthy growth comes from informed supporters.'), 'Share the APX Overview', '/token'),
  },
  {
    name: 'APX — Investor Re-Engagement',
    subject: 'Reconnect with APX: Review What Is Developing',
    body: shell('Take another look at the APX direction', 'If you have not checked in recently, this is a good time to review the project information, current platform features, and the utility initiatives under development.', card('Keep learning as the project evolves', 'The most valuable perspective comes from following progress over time. Review official updates, revisit your goals, and decide whether APX still fits your own digital-asset strategy.'), 'Return to APXFund', '/dashboard'),
  },
]
