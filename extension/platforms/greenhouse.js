export default {
 id:'greenhouse',hosts:['greenhouse.io'],path:'/embed/job_app',
 marker:'#grnhse_app,#application_form[action*="greenhouse"],.application--form .select__control',
 field:'.input-wrapper,.select,.file-upload,.application-question,.field',label:'.label,.select__label,.file-upload__label',
 error:'.input-error,.select__error,.field_with_errors .error',busy:'.select__loading-indicator',
 education:'[data-testid=education],.education',employment:'.employment',option:'.select__option',
 lookup:'.select__input',receipt:'#application_confirmation',
 names:{first_name:'First name',last_name:'Last name',discipline:'Field of study',resume:'Resume',cover_letter:'Cover letter'}
}
