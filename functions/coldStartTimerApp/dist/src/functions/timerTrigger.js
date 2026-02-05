"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.timerTrigger = void 0;
const functions_1 = require("@azure/functions");
function timerTrigger(myTimer, context) {
    return __awaiter(this, void 0, void 0, function* () {
        const endpoints = [
            'https://specsavercoldstartwesteubase-f5guc8fcfrcrcvf9.westeurope-01.azurewebsites.net/api/httptrigger',
            'https://specsavercoldstartsoucemapsonly-hzd7fmekdvhhdxed.westeurope-01.azurewebsites.net/api/http-with-keyvault-prewarm',
            'https://specsavercoldstartweu-cffnamg2gng7fmej.westeurope-01.azurewebsites.net/api/http-with-keyvault-prewarm',
            'https://specsavercoldstartwesteufromappsetting-hpa7bkd5hjatf4d8.westeurope-01.azurewebsites.net/api/http-with-keyvault-prewarm',
            'https://specsavercoldstarthellooptimizewebpack-gfbyhre0eeemcxc9.westeurope-01.azurewebsites.net/api/httptrigger',
            'https://specsavercoldstarthellooptimizewebpakwtharg-cng5e3dne4djgmem.westeurope-01.azurewebsites.net/api/httptrigger',
            'https://specsavercoldstarthelloworld-hufqadcjd6drdqah.westeurope-01.azurewebsites.net/api/httptrigger',
            'https://specsavercoldstarthellowtharg-h4awenbnfuanaten.westeurope-01.azurewebsites.net/api/httptrigger',
            'https://specsavercoldstarthellooptimizeesbuild-gygzh9h6d6afevc2.westeurope-01.azurewebsites.net/api/httpTrigger',
            'https://specsavercoldstarthellooptimalesbuildwtharg-fwbsfuamhwbtambe.westeurope-01.azurewebsites.net/api/httptrigger',
            'https://specsavercdbaselinewebsitemounttrue-cqcbhkbfb3avc7fm.canadacentral-01.azurewebsites.net/api/httpTrigger',
            'https://specsavercdbaselinewebsitemountfalse-dtbghqc6dhdbcbdq.westeurope-01.azurewebsites.net/api/httpTrigger',
            'https://specsavercdbaselinewebsitemountnone-eaftapctcudfgcdj.westeurope-01.azurewebsites.net/api/httpTrigger',
            'https://specsavercdcustappwebsitemounttrue-g0h6g7edb7edgqd8.westeurope-01.azurewebsites.net/api/http-with-keyvault-prewarm',
            'https://specsavercdcustappwebsitemountfalse-g7cya3dsc4fnfwbj.westeurope-01.azurewebsites.net/api/http-with-keyvault-prewarm',
            'https://specsavercdcustappwebsitemountnone-dagtdkcsefg8axgs.westeurope-01.azurewebsites.net/api/http-with-keyvault-prewarm',
            'https://nodehelloworldwithotel-evhgb7asbbd0gte6.westeurope-01.azurewebsites.net/api/httpTrigger',
            'https://coldstartpythonwithotel-cuh0fjcch9fyhahp.westeurope-01.azurewebsites.net/api/http_trigger',
            'https://coldstartpython-hybvavhhcrd4c3bv.westeurope-01.azurewebsites.net/api/http_trigger',
        ];
        context.log(`Timer function started - calling ${endpoints.length} endpoints`);
        for (let i = 0; i < endpoints.length; i++) {
            const endpoint = endpoints[i];
            context.log(`Calling endpoint ${i + 1}/${endpoints.length}:`, endpoint);
            try {
                const response = yield fetch(endpoint, {
                    method: 'GET',
                    headers: {
                        'Content-Type': 'application/json',
                        'User-Agent': 'Azure-Functions-Timer-App'
                    }
                });
                if (response.ok) {
                    const responseText = yield response.text();
                    context.log(`Successfully called endpoint ${i + 1}. Status: ${response.status}, Response: ${responseText}`);
                }
                else {
                    context.log(`HTTP call failed for endpoint ${i + 1}. Status: ${response.status} ${response.statusText}`);
                }
            }
            catch (error) {
                context.error(`Error calling endpoint ${i + 1} (${endpoint}):`, error);
            }
        }
        context.log('Timer function completed.');
    });
}
exports.timerTrigger = timerTrigger;
functions_1.app.timer('timerTrigger', {
    schedule: '* */30 * * * *',
    handler: timerTrigger
});
//# sourceMappingURL=timerTrigger.js.map