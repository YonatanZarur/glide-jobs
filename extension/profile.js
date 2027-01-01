// name | display label | editor | equivalent captions
export const sections=[
 ['Identity and address',[
 'phoneCode|Phone country code','citizenship|Country of citizenship','legalName|Full legal name|text|legal full name','middle|Legal middle name','preferred|Preferred first name','suffix|Name suffix',
 'permanentAddress|Permanent address','preferredJobLocation|Preferred job location|text|preferred work location','currentLocation|Current location','phoneCountry|Phone country','address|Address line 1','address2|Address line 2','county|County','phoneType|Phone type','website|Personal website|url|personal website url',
 'pronouns|Pronouns','languages|Spoken languages|long|languages spoken']],
 ['Academic details',[
 'schoolState|University state or province','schoolCountry|University country','schoolLocation|School location|text|university location|institution location','schoolAddress|University address|text|school address','degreeCompleted|Have you completed your degree?|yes|degree completed|degree completed?','term|Graduation term (e.g. Spring)','transcriptLevel|Transcript level (e.g. Undergraduate)','proof|Can provide proof of enrollment?|yes','minor|Minor|text|academic minor','gradDate|Expected graduation date|date|anticipated graduation date','schoolStart|University start date|date','standing|Academic standing|text|class standing|current academic year','enrollment|Enrollment status',
 'enrolled|Are you currently enrolled?|yes','fullStudent|Are you a full-time student?|yes','returning|Will you return to school after the internship?|yes|will you be returning to school after the internship|returning student status',
 'credit|Are you seeking academic credit?|yes','creditHours|Hours required for academic credit|number','scale|GPA scale','coursework|Relevant coursework|long','honors|Academic honors|long','examDates|Exam and class schedule conflicts|long']],
 ['Experience and skills',[
 'employer|Current employer','title|Current job title','history|Employment history|long|work history','projects|Projects|long|describe your projects|relevant projects','leadership|Leadership experience|long','activities|Extracurricular activities|long',
 'skills|Technical skills|long|skills','programming|Programming languages|long','experience|Years of professional experience|number|total years of experience|years of experience','certifications|Professional certifications|long','internships|Previous internships|long']],
 ['Eligibility and immigration',[
 'visa|US visa status|text|current US visa status','cpt|Are you eligible for CPT?|yes|cpt eligibility','opt|Are you eligible for OPT?|yes|opt eligibility','stemOpt|Are you eligible for STEM OPT?|yes',
 'sponsorNow|Do you currently require US visa sponsorship?|yes|do you require sponsorship to work in the us now',
 'sponsorFuture|Will you require US visa sponsorship in the future?|yes|will you require sponsorship to work in the us in the future',
 'age18|Are you at least 18 years old?|yes|are you 18 years of age or older','clearance|Current security clearance|text|security clearance level','hasClearance|Do you hold an active security clearance?|yes']],
 ['Availability and compensation',[
 'roles|Preferred roles|long','industries|Preferred industries|long','arrangements|Preferred work arrangements','weeks|Weeks available|number','notice|Notice period','endDate|Available end date|date|latest end date','duration|Available internship duration|text|internship duration','hours|Hours available per week|number|how many hours per week can you work|weekly availability in hours',
 'schedule|Availability and scheduling constraints|long','fullTime|Can you work full time during the internship?|yes','travel|Willing to travel?|yes|are you willing to travel','travelPercent|Travel percentage','remote|Can you work remotely?|yes',
 'driversLicense|Do you have a valid driver’s license?|yes','transport|Do you have reliable transportation?|yes','housing|Do you need housing assistance?|yes','cities|Preferred work locations|long','pay|Compensation expectations|text|expected compensation','hourly|Desired hourly rate','annual|Desired annual salary']],
 ['Employer-specific answers',[
 'forCompany|Exact employer name for this section','priorApplication|Have you applied to this company before?|yes|have you previously applied here','priorEmployment|Have you worked for this company before?|yes|have you previously worked here',
 'referred|Were you referred by an employee?|yes','referrer|Employee referral name','source|How did you hear about this position?|text|how did you hear about this job','motivation|Why do you want to work here?|long|why are you interested in this company','message|Message to hiring manager|long|message to the hiring manager']],
 ['Optional self-identification',[
 'gender|Gender|text|voluntary self-identification of gender','ethnicity|Ethnicity','race|Race|text|which category best describes your race','hispanic|Are you Hispanic or Latino?|yes',
 'disability|Disability status|text|voluntary self-identification of disability','veteran|Veteran status|text|voluntary self-identification as a protected veteran']],
 ['Short answers',[
 'about|Tell us about yourself|long|tell me about yourself','strengths|What are your strengths?|long','goals|Career goals|long|what are your career goals','learning|What do you hope to learn from an internship?|long','teamwork|Describe a time you worked on a team|long','challenge|Describe a challenge you overcame|long','achievement|What accomplishment are you most proud of?|long','extra|Additional information|long|anything else you would like us to know']]
].map(([title,rows])=>[title,rows.map(row=>{const [key,label,type='text',...aliases]=row.split('|');return {key,label,type,aliases}})])
export const extraFields=sections.flatMap(([,rows])=>rows)
export const perEmployer=new Set(sections.find(([title])=>title==='Employer-specific answers')[1].map(r=>r.key))
export const documents=['resume','coverLetter','transcript']
export const mappingKeys=['first','last','email','phone','address','city','state','country','zip','school','major','degree','gradDate','year','github','linkedin','website','portfolio','skills','programming','preferred','minor']

export const repeats={
 education:{school:'School',schoolState:'University state or province',schoolCountry:'University country',schoolLocation:'School location',schoolAddress:'University address',degreeCompleted:'Degree completed (Yes or No)',major:'Major',minor:'Minor',degree:'Degree',gpa:'GPA',schoolStart:'Enrollment date',gradDate:'Graduation date'},
 employment:{employer:'Employer name',title:'Job title',start:'Start date',end:'End date',duties:'Responsibilities',city:'City',state:'State or province',country:'Country'},
 permits:{country:'Country',authorized:'Authorized to work?',sponsorNow:'Require sponsorship now?',sponsorFuture:'Require sponsorship in the future?'}
}
