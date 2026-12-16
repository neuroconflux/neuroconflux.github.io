# NeuroConflux

[Interactive project site](https://neuroconflux.github.io/) for any-to-any translation across EEG, MEG, fMRI, images and text.

## Explore

- **Translation** compares predictions to recordings for six stimuli and six directions. Choose a thumbnail to lock the stimulus or choose Default for the selected example in each direction.
- **Method** illustrates single and multi-source paths through shared coordinates.
- **Decoding** pairs images and captions for each stimulus. Select Direct, either intermediate modality or [Compare all paths](https://neuroconflux.github.io/?sample=fmri-granola&view=compare#decoding). Images and text use separate runs. The ranked list always uses direct retrieval.
- **Fusion** compares individual and joint image and text inputs.
- **Results** explains the evaluation protocols for the displayed measurements.

The examples use saved predictions. The [EEG cortex](https://neuroconflux.github.io/?route=meg2eeg#translation) is a relative template estimate from preprocessed trial averages, with an approximate inverse of session whitening and a fixed dSPM operator on fsaverage. Both EEG and MEG retain their sensor maps.

The [fMRI cortex](https://neuroconflux.github.io/?route=eeg2fmri#translation) uses the [THINGS sub-01 voxel table](https://doi.org/10.25452/figshare.plus.20492835.v2) and [participant cortical surfaces](https://doi.org/10.25452/figshare.plus.20496702) (Hebart et al., CC0). The published pycortex nearest-neighbor map samples 4,422 of 6,036 visual voxels. Regional averages use all corresponding voxels. The Profiles view projects response similarity into three PCA coordinates without anatomical axes. Grid retains stored voxel order.

## Run locally

Open `index.html` in a browser or run `python3 -m http.server 8000 --bind 127.0.0.1` from the repository root. No build, training or server-side inference is required.

## Credits

The site uses THINGS stimuli and recordings, a FreeSurfer template, MNE sensor layouts, and the THINGS-MEG CTF reference helmet. Template surfaces are available via [Nilearn](https://nilearn.github.io/stable/modules/description/fsaverage5.html). See the [THINGS initiative](https://things-initiative.org/) and [THINGS-MEG](https://openneuro.org/datasets/ds004212) for original data and terms. Original stimuli and third-party material remain subject to their respective licenses.

DM Sans and Manrope font licenses are in `assets/`. Additional notices are in `THIRD_PARTY_LICENSES.txt`. The presentation takes inspiration from [NeuroPlato](https://neuroplato.github.io/).
