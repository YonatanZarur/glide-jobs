export default {
  "hosts": [
    "successfactors.com",
    "successfactors.eu"
  ],
  "path": "/career",
  "marker": "[id^=sfApplication],#jobApplyPage,.sfApplyField",
  "field": ".sfApplyField,.sapUiFormElement",
  "label": ".sfApplyLabel,.sapMLabel",
  "error": ".sapMMessageStripError",
  "busy": ".sapUiLocalBusyIndicator",
  "option": ".sapMLIB",
  "employment": ".sfWorkExperience",
  "education": ".sfEducation",
  "id": "successfactors",
  "lookup": "input.sapMComboBoxInner",
  "step": ".sapMWizardProgressNavStepCurrent"
}
