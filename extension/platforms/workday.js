export default {
 id:'workday',hosts:['myworkdayjobs.com','myworkdaysite.com'],path:'/apply/applyManually',
 marker:'[data-automation-id^="formField-"],[data-automation-id="jobPostingHeader"],[data-automation-id=bottom-navigation-next-button]',
 field:'[data-automation-id^="formField-"]',label:'[data-automation-id=formLabel]',
 step:'[data-automation-id=progressBarActiveStep],[data-automation-id=pageHeaderTitle]',
 error:'[data-automation-id=inputError],[data-automation-id=errorMessage]',busy:'[data-automation-id=loadingSpinner]',
 education:'[data-automation-id^=education-],[data-automation-id=educationSection] [data-automation-id=panel-set]',
 employment:'[data-automation-id^=workExperience-],[data-automation-id=workExperienceSection] [data-automation-id=panel-set]',
 option:'[data-automation-id=promptOption]',lookup:'[data-automation-id=searchBox]',
 next:'[data-automation-id=bottom-navigation-next-button]',receipt:'[data-automation-id=confirmationMessage]',
 names:{legalNameSection_firstName:'First name',legalNameSection_lastName:'Last name',addressSection_countryRegion:'State',addressSection_country:'Country',addressSection_postalCode:'Postal code',schoolName:'University',fieldOfStudy:'Field of study',degree:'Degree',companyName:'Employer',jobTitle:'Job title'}
}
