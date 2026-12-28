export const legacyGmailQuery='newer_than:90d {subject:application subject:interview subject:offer "thank you for applying" "next steps"}';
const terms='subject:application subject:interview subject:offer "thank you for applying" "thanks for applying" "application received" "application for" "application submitted" "interview invitation" "job offer" "your application" "next steps" "not moving forward" "not be moving forward" "will not proceed" "not selected" "not been selected" "not shortlisted" "other candidates" "other applicants" "another candidate" "position has been filled" "role has been filled" "unsuccessful" "unable to offer" "unable to proceed" "regret to inform"';
export function gmailHistoryQuery(range='365'){
 if(!['90','365','all'].includes(range))throw Error('Choose the last 90 days, last year, or all mail.');
 return `${range==='all'?'':`newer_than:${range}d `}{${terms}} -in:spam -in:trash`;
}
export const defaultGmailQuery=gmailHistoryQuery('90');
